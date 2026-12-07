# WorkBench — Changelog

## Unreleased

### Phase 2 (compile service + editor integration)
- `apps/compile`: Fastify service with zod-validated env, structured pino logs and a shared error shape
- Real `arduino-cli` 1.1.1 with `arduino:avr` 1.8.6 and `Servo` 1.3.0 baked into a Node 20 image; compiles offline
- Pipeline: validate → include allowlist → hash → LRU/disk cache → rate limit → single-flight → bounded queue → compile → parse → cleanup
- GCC diagnostic parser with exact lines, path scrubbing, 12 friendly hints, setup/loop and linker-overflow messages
- `POST /api/compile`, `GET /health`, `GET /version`; 400/413/422/429/503/504 with Retry-After where it applies
- Hardened compose: read-only root, tmpfs jobs, 1.5 CPU / 1 GB, all caps dropped, non-root, persistent build cache
- Web: Monaco editor with Arduino language, completion, hover, signature help and snippets
- Error markers, red line tint, far-right error dots; Build Output drawer with status text, diagnostics and memory bars
- Compile button + status dot, `Execute → Compile`, `File → Reset sketch`, `Ctrl+B`, `F8`/`Shift+F8`, `Esc`
- Build state machine: `idle → compiling → success|failed|error`, `success → stale` on edit, HEX cleared on every new build
- Unit tests (187 compile, 36 web), integration and security suites against the real compiler, Playwright flows, load script
- `docs/LOAD_TEST.md`: measured 2 cold compiles/s and 2 558 cache-hit req/s per instance, sized to 6 instances for 1000 students

### Phase 1 (UI rebuild)
- Page shell rebuilt with CSS Grid: menu pill strip, code column, board panel
- Design tokens replaced with the rebuild palette, radii, shadows and 8 signal colours with accessible ink variants
- Local Inter + JetBrains Mono via `@fontsource` (no CDN)
- Code panel: dark editor, line numbers, deterministic C++ highlighting, wrapped lines
- Serial strip: collapsed `count= 18`, expands to a 244px log, Send input
- Arduino Uno SVG (686 × 534): USB-B left, digital header top, power/analog bottom, 25.4 pitch, USB/DC jack/reset/crystal/328P/16U2/ICSP/regulator/caps/LEDs/silk
- 25 tiles: top bus strip, left stack, right LED stack, bottom strip with A1/A4 meters
- Tiles are visual-only with working local controls: toggles, modes, sliders, waveform pickers, baud selects, pin pickers
- Demo connection lines for PUSH 01→D4, LED 03→D3, LED 04→D5, SERIAL→D0/D1, MOTOR→D9/D2/D3, I2C→A4/A5, SERVO→D8
- Responsive 1280/1440/1920 with "Best on a laptop or larger screen" pill below 1280
- Playwright smoke suite (11 tests) + Vitest store tests; screenshots in `apps/web/artifacts/`
- `npm run overlay` blends `reference/ui-reference.png` at 50% once the reference asset is supplied

### Phase 1 (Foundations, superseded)
- Repo scaffold: Vite + React + TypeScript, Zustand, CSS Modules
- Design tokens and agent rules
- Initial layout shell: menu bar, code panel, board panel, empty tiles
