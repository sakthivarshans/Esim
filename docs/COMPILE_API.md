# Compile API

The compile service turns an Arduino sketch into an Intel HEX file plus memory
stats, using a real `arduino-cli` toolchain baked into the image. It never runs
the firmware; Phase 2 stops at "here is a valid HEX".

- Base URL in development: `http://localhost:8787`
- The web app calls `/api/compile`; Vite proxies it in development.
- All responses are JSON. Errors never echo the sketch and never contain
  server paths: any diagnostic file path is rewritten to `sketch.ino` or to the
  library's base name.

## `POST /api/compile`

```json
{ "sketch": "void setup() {}\nvoid loop() {}\n", "board": "uno" }
```

| Field    | Type   | Rules                                                        |
| -------- | ------ | ------------------------------------------------------------ |
| `sketch` | string | Required. At most 64 KB (65 536 bytes) after normalisation.   |
| `board`  | string | Optional, defaults to `uno`. Only `uno` is accepted in 0.2.0. |

Normalisation before hashing or compiling: NUL bytes are removed, and CRLF or a
lone CR becomes LF. Nothing else is normalised — whitespace edits change the
hash, which is what makes the editor's "stale" state honest.

### Success — `200`

```json
{
  "ok": true,
  "hash": "9f2c…",
  "cached": false,
  "hex": ":100000000C945C000C946E000C946E000C946E00CA\n…\n:00000001FF",
  "stats": {
    "flashBytes": 924,
    "flashMax": 32256,
    "flashPct": 2,
    "ramBytes": 9,
    "ramMax": 2048,
    "ramPct": 0
  },
  "warnings": [],
  "durationMs": 912,
  "toolchain": { "core": "arduino:avr@1.8.6", "cli": "1.1.1" }
}
```

`hash` is `sha256(sketch + "|" + board + "|" + coreVersion)`. `cached` is true
only when the result came from the result cache. `warnings` uses the same shape
as `errors` below, with `severity: "warning"`.

### Build failure — still `200`

A sketch that does not compile is a normal outcome, not an HTTP error:

```json
{
  "ok": false,
  "hash": "4b71…",
  "errors": [
    {
      "line": 4,
      "col": 3,
      "severity": "error",
      "file": "sketch.ino",
      "message": "expected ';' before '}' token",
      "hint": "Add a semicolon at the end of the statement on line 4.",
      "detail": "   4 |   pinMode(ledPin, OUTPUT)\n     |                           ^"
    }
  ],
  "warnings": [],
  "durationMs": 803
}
```

There is never a `hex` field when `ok` is false. A failed build is cached too,
so pressing Compile twice on the same broken sketch is instant.

### Errors

| Status | Code               | When                                                        | Retry-After |
| ------ | ------------------ | ----------------------------------------------------------- | ----------- |
| 400    | `BAD_REQUEST`      | Body is not JSON, no `sketch`, unknown `board`, unknown route | no          |
| 413    | `SKETCH_TOO_LARGE` | Body over 80 KB, or `sketch` over 64 KB                     | no          |
| 422    | `FORBIDDEN_INCLUDE`| A `#include` outside the allowlist, a quoted include, `..`, an absolute path, a macro-built include, or an obfuscated directive | no |
| 429    | `RATE_LIMITED`     | Per-IP budget spent (30/min general, 12/min cache misses)    | yes, seconds |
| 503    | `BUSY`             | Queue full, or estimated wait above 30 s                    | yes, seconds |
| 504    | `COMPILE_TIMEOUT`  | The compiler exceeded 15 s; its process group is killed      | no          |
| 500    | `INTERNAL`         | Unexpected server fault                                      | no          |

Every error has the same shape:

```json
{ "error": { "code": "RATE_LIMITED", "message": "Too many compiles. Try again in 12 seconds." } }
```

`message` is written for a student, in one sentence, and says what to do next.

## `GET /health`

```json
{
  "ok": true,
  "version": "0.2.0",
  "uptimeSec": 42,
  "toolchain": { "core": "arduino:avr@1.8.6", "cli": "1.1.1", "fqbn": "arduino:avr:uno" },
  "queue": { "depth": 0, "running": 0, "concurrency": 2, "maxQueue": 100, "averageDurationMs": 940 },
  "cache": { "entries": 17 }
}
```

## `GET /version`

```json
{
  "version": "0.2.0",
  "toolchain": { "core": "arduino:avr@1.8.6", "cli": "1.1.1" },
  "board": "uno",
  "limits": { "sketchBytes": 65536, "timeoutMs": 15000, "rateLimitPerMin": 30 }
}
```

## Request pipeline

1. Validate the body and the board.
2. Scan includes: comments and line continuations are stripped first, so
   `// #include <x>` and `#inc\<newline>lude <x>` cannot slip through.
3. Hash and look in the result cache (memory LRU + disk).
4. Rate-limit the IP. Cache hits only spend the general budget.
5. Collapse identical in-flight builds (single-flight) so 50 students opening
   the same starter sketch cause one compile.
6. Queue the job. Two compiles run at once; up to 100 wait.
7. Create a unique job directory, run `arduino-cli` with an argument array (no
   shell), and kill the whole process group on timeout.
8. Parse diagnostics, read the HEX and the memory stats.
9. Delete the job directory in a `finally`, success or not.

## Include allowlist

`Arduino.h`, `Servo.h`, `Wire.h`, `SPI.h`, `SoftwareSerial.h`, `EEPROM.h`,
`avr/io.h`, `avr/interrupt.h`, `avr/pgmspace.h`, `avr/sleep.h`, `avr/wdt.h`,
`math.h`, `stdlib.h`, `string.h`, `stdint.h`, `stdio.h`, `util/delay.h`.

Anything else is rejected with 422 before the compiler starts. This keeps the
image's library set fixed and prevents students from reading host files through
the preprocessor.

## Preprocessor directives

The scanner strips comments and splices line continuations **before** looking at
directives, so `// #include <x>`, `#inc\<newline>lude <x>`, `%:` digraphs and
whitespace tricks cannot hide an include. A `#include` whose header name is built
from a macro is rejected because the real header cannot be verified.

`#pragma` is allowed only for families that do not touch files or the toolchain:

`once`, `pack`, `region`, `endregion`, `mark`, `message`, `GCC diagnostic`,
`GCC poison`, `GCC system_header`.

Everything else (for example `#pragma GCC dependency "file"`) is rejected with a
message that lists the supported set. `#line` is always rejected: it would make
every diagnostic line number wrong, which is the one promise this phase makes to
students. The reason is in `DECISIONS.md`.

## Caching

- Key: the compile hash above.
- Memory: LRU, 500 entries or 50 MB, whichever comes first.
- Disk: one JSON file per hash under `CACHE_DIR`, so a restart stays warm.
- A timeout is never cached; a build failure is.
