# WorkBench — browser-based Arduino Uno simulator

WorkBench is a browser-based Arduino Uno simulator for engineering students, in the spirit
of Wokwi and Tinkercad Circuits. The target experience: write Arduino C++ in the editor,
wire virtual parts to Uno pins, press Run, and watch the real compiled firmware drive
LEDs, buttons, pots, servos, motors, serial, I2C and SPI.

> **Phase 1 (UI rebuild) is complete.** The workspace, 25-part board layout, menus,
> editor and serial monitor are implemented and covered by Playwright smoke tests.
> Simulation, compilation and exports are the next phase.

## Repository layout

```
apps/web       Vite + React + TypeScript UI (Zustand, CSS Modules)
apps/compile   Stateless sketch compile service (arduino-cli wrapper)
reference/     Reference screenshot slot for visual comparison
SPEC.md        Product specification and build phases
DESIGN.md      Design tokens and component specifications
DECISIONS.md   Ambiguity log for phase decisions
```

## Run the UI

```bash
npm install          # installs both workspaces
npm run dev          # starts apps/web on http://localhost:5173
```

Or from the app folder:

```bash
cd apps/web
npm run dev
```

## Verify

```bash
cd apps/web
npm run typecheck    # strict TypeScript
npm run lint         # ESLint
npm run test:unit    # Vitest
npm run test:e2e     # Playwright smoke suite (also writes artifacts/)
npm run build        # production bundle
```

Screenshots land in `apps/web/artifacts/`. To compare against the design reference,
place the supplied `ui-reference.png` at `reference/ui-reference.png` and run
`npm run overlay` from `apps/web`.

## Status

- Phase 1: UI shell, menu bar, editor, serial monitor, Uno SVG, 25 tiles, pin pickers,
  demo wiring, responsive 1280/1440/1920 layout.
- Next: sketch compilation, AVR simulation in a Web Worker, live signals and exports.

See `SPEC.md` for the full phase plan and acceptance tests.
