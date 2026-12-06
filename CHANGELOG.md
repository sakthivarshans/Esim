# WorkBench — Changelog

## Unreleased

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
