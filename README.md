# WorkBench — browser-based Arduino Uno simulator

WorkBench is a browser-based Arduino Uno simulator for engineering students, in the spirit
of Wokwi and Tinkercad Circuits. The target experience: write Arduino C++ in the editor,
wire virtual parts to Uno pins, press Run, and watch the real compiled firmware drive
LEDs, buttons, pots, servos, motors, serial, I2C and SPI.

> **Phase 2 (compile service + editor integration) is complete.** Students write Arduino
> code in a Monaco editor, press Compile, and get either a valid Intel HEX with memory
> stats or precise errors on the correct lines. Firmware execution is Phase 3.

## Repository layout

```
apps/web       Vite + React + TypeScript UI (Monaco, Zustand, CSS Modules)
apps/compile   Fastify compile service wrapping a pinned arduino-cli toolchain
reference/     Reference screenshot slot for visual comparison
docs/          COMPILE_API.md, OPERATIONS.md, LOAD_TEST.md
SPEC.md        Product specification and build phases
DESIGN.md      Design tokens and component specifications
DECISIONS.md   Ambiguity log for phase decisions
```

## Run everything

```bash
npm install                       # installs both workspaces
docker compose up --build         # compile service on http://localhost:8787
npm run dev                       # UI on http://localhost:5173 (proxies /api)
```

`npm run dev:compile` runs the service on the host instead, if `arduino-cli` is
installed. The full image is the supported path: the toolchain is baked in and
the container compiles with no network access.

## Verify

```bash
npm run typecheck                 # both workspaces, strict
npm run lint                      # both workspaces
npm run test:unit                 # Vitest, no Docker
npm run test:int                  # real arduino-cli in Docker (19 cases)
npm run test:security             # HTTP hardening and limits (15 cases)
npm run test:load                 # load scenarios A/B/C under the 1.5 CPU cap
npm run test:e2e                  # Playwright; starts the compile service itself
npm run test                      # unit + integration + e2e
```

Screenshots land in `apps/web/artifacts/`. To compare against the design reference,
place the supplied `ui-reference.png` at `reference/ui-reference.png` and run
`npm run overlay` from `apps/web`.

## Status

- Phase 1: UI shell, menu bar, 25-tile board, pin pickers, demo wiring, responsive layout.
- Phase 2: real offline compilation, Monaco editor with Arduino completion and live
  diagnostics, Build Output drawer with memory usage, compile shortcuts, build cache,
  hardened container, unit/integration/security/load/e2e coverage.
- Next: AVR simulation in a Web Worker, live signals and exports.

See `SPEC.md` for the full phase plan and acceptance tests.
