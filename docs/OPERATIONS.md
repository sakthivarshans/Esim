# Operations

How to run the WorkBench compile service, and what to do when it misbehaves.

## What is in the box

| Piece              | Where                                   |
| ------------------ | --------------------------------------- |
| HTTP service       | `apps/compile/src` (Fastify, Node 20)   |
| Toolchain          | `arduino-cli` 1.1.1 + `arduino:avr` 1.8.6 + `Servo` 1.3.0, all baked in |
| Image              | `apps/compile/Dockerfile`, tag `workbench-compile:0.2.0` |
| Compose            | `docker-compose.yml` at the repo root   |
| One-shot compiler  | `node dist/cli.js sketch.ino` (or stdin) |

The toolchain is installed **at image build time and never at runtime**. A
running container needs no internet access.

## Run it

```bash
docker compose up --build          # http://localhost:8787
curl -s localhost:8787/health
curl -s localhost:8787/version
```

Local development without Docker (requires `arduino-cli` on the host):

```bash
npm run dev:compile                # tsx watch src/index.ts, reads apps/compile/.env
```

The web app's dev server proxies `/api` to `http://localhost:8787`, so
`npm run dev` plus `npm run dev:compile` is the full loop.

## Prove it works offline

The image must compile with every network interface removed:

```bash
docker run --rm -i --network none workbench-compile:0.2.0 \
  node dist/cli.js /dev/stdin < apps/compile/test/sketches/blink.ino
```

A successful run prints `"ok": true`, `"flashBytes": 924`, `"ramBytes": 9` and
a HEX ending in `:00000001FF`.

## Hardening in `docker-compose.yml`

| Control                | Value                              | Why |
| ---------------------- | ---------------------------------- | --- |
| `read_only`            | `true`                             | Nothing in the image is writable. |
| `tmpfs /tmp`           | 64 MB, mode 1777                   | Node and vitest scratch. |
| `tmpfs /tmp/jobs`      | 256 MB                             | One UUID directory per build, deleted in `finally`. |
| `volumes`              | `build-cache`, `result-cache`      | Survive restarts, keep compiles warm. |
| `cpus`                 | `1.5`                              | One compile is single-core; two run concurrently. |
| `mem_limit`            | `1g`                               | Comfortable for two `cc1plus` processes. |
| `cap_drop`             | `ALL`                              | No capabilities are needed. |
| `security_opt`         | `no-new-privileges:true`           | Blocks setuid escalation. |
| `pids_limit`           | `256`                              | A fork bomb in a build cannot take the host down. |
| `restart`              | `unless-stopped`                   | Survives a host reboot. |

Egress should be denied at the network layer (a Docker network with
`internal: true`, or a firewall rule). The service itself never makes outbound
connections; the compile child process inherits the same restriction.

## Environment

All variables are validated at startup by `src/config.ts`. An invalid value
stops the process with a message naming the variable; it never fails on the
first request instead. See `apps/compile/.env.example` for the full list.

The ones an operator actually changes:

| Variable               | Default | Effect |
| ---------------------- | ------- | ------ |
| `COMPILE_CONCURRENCY`  | `2`     | Compiles running at once. |
| `MAX_QUEUE`            | `100`   | Requests allowed to wait before `503 BUSY`. |
| `MAX_QUEUE_WAIT_MS`    | `30000` | Estimated wait above which we refuse instead of queueing. |
| `COMPILE_TIMEOUT_MS`   | `15000` | Hard kill for one build. |
| `RATE_LIMIT_PER_MIN`   | `30`    | Per-IP requests per minute. |
| `RATE_LIMIT_MISS_PER_MIN` | `12` | Per-IP cache misses per minute. |
| `ALLOWED_ORIGIN`       | `http://localhost:5173` | The only browser origin allowed by CORS. |
| `TRUST_PROXY`          | `false` | Only enable behind a proxy that overwrites `X-Forwarded-For`. |
| `LOG_LEVEL`            | `info`  | `silent` in tests. |

## Logs

Structured JSON on stdout, one line per event. A finished compile logs
`outcome`, the first 12 characters of the hash, `cached`, `queueWaitMs` and
`durationMs`. The sketch is redacted and must never appear in a log line.

Useful greps:

```bash
docker compose logs -f compile | grep '"outcome":"failed"'
docker compose logs -f compile | grep '"outcome":"timeout"'
```

## Health and capacity

`GET /health` reports queue depth, running compiles, the concurrency limit and
the cache size. A healthy idle instance has `depth: 0`, `running: 0` and a
non-zero `cache.entries` after the first compile.

Sizing rule of thumb: one instance with `COMPILE_CONCURRENCY=2` measured **2 cold
compiles per second (120/min)** and **2 558 cache-hit requests per second** on an
8-core host. See `docs/LOAD_TEST.md` for the raw numbers and the 1000-student
estimate (5 instances minimum, 6 recommended).

## Failure playbook

| Symptom | Likely cause | Fix |
| ------- | ------------ | --- |
| Startup exits with `Invalid compile service configuration` | A bad env value | Read the named variable in the message. |
| Every compile fails at line 1 with a download message | `ARDUINO_DIRECTORIES_*` missing from the child environment | The runner forwards `ARDUINO_*`; check the image env. |
| `503 BUSY` for everyone | Queue saturated or a stuck build | Check `/health`; restart the container to cancel the queue. |
| `504 COMPILE_TIMEOUT` for normal sketches | Cold cache on a slow host | Raise `COMPILE_TIMEOUT_MS` modestly; keep the build-cache volume. |
| `429` for a whole classroom | Many students behind one NAT IP | Raise `RATE_LIMIT_PER_MIN`, or put the service behind a proxy and set `TRUST_PROXY=true`. |
| Compiles get slower over time | Build cache volume full | `docker volume rm` the `build-cache` volume; it rebuilds on demand. |

## Data and privacy

- Sketches live only in the job directory for the duration of a build.
- The result cache stores the compiled result, not the source. The key is a
  hash and the value is the HEX, stats and diagnostics.
- Logs never contain sketch text.
- There are no secrets in the image or the repository.
