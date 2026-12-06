# MASTER PROMPT: Browser-based Arduino Simulator for Students

Paste this whole file into opencode as the first message, and also save it in the repo root as `SPEC.md`. Work **one phase at a time** (see "Build phases"). Do not skip ahead. After each phase, run the tests and stop for review.

---

## 1. Role and goal

You are a senior full-stack engineer and UI engineer. Build, from scratch, a **browser-based Arduino Uno simulator** for engineering students, in the spirit of Wokwi and Tinkercad Circuits.

A student must be able to:

1. Write Arduino C++ code in an editor.
2. Attach virtual parts (LEDs, buttons, potentiometers, servo, motor, piezo, serial, I2C, SPI, pulser, function generator) to Arduino pins.
3. Press Run and watch the parts behave correctly, driven by the real compiled firmware.
4. Watch live graphs and a dashboard of the pin and part signals.
5. At the end, **download**: (a) an image of the circuit, (b) the source code, (c) a complete PDF report that includes the dashboard they used.

Target scale: **1000+ students**, many on low-end school laptops. It must be stable, fast and error-free in every supported flow. Correctness beats feature count.

Database and accounts are **out of scope for now** (see section 11). Focus 100% on the application.

## 2. Non-negotiable rules for the agent

- No placeholders, no `TODO`, no fake or mocked simulation output, no "left as an exercise". Every button, menu item and control that is visible must work, or must not be shown.
- Never claim something works without running it. After each phase run: type check, lint, unit tests, and the Playwright smoke tests. Paste the real results.
- Keep files small and single-purpose (target under 300 lines). One part = one folder.
- TypeScript strict mode. No `any` unless commented with a reason.
- Every error path shows a specific, human message (example: "Line 12: 'ledPin' was not declared in this scope"), never a generic "Something went wrong".
- Do not add dependencies without stating why. Prefer well-maintained ones listed below.
- If a requirement is ambiguous, pick the simplest option that satisfies the acceptance criteria, write it in `DECISIONS.md`, and continue.

## 3. Tech stack (use exactly this unless you justify a change in DECISIONS.md)

- **Frontend:** Vite + React + TypeScript, Zustand for state, CSS Modules (no Tailwind utility soup, no UI kit)
- **Code editor:** Monaco Editor (C++ mode, Arduino keyword highlighting, inline error markers)
- **CPU emulation:** `avr8js` (ATmega328P at 16 MHz). It provides GPIO, Timer0/1/2 (PWM), USART, ADC, SPI, TWI, external interrupts, EEPROM
- **Compile service:** a small stateless Node service wrapping `arduino-cli` (core `arduino:avr`) in Docker. Input: sketch text. Output: Intel HEX or structured compiler errors. Cache results by SHA-256 of the sketch so identical code never recompiles. Queue with a concurrency limit and a timeout (15 s). Rate limit per IP
- **Simulation runs in a Web Worker.** The UI thread never runs the CPU loop
- **Charts and dashboard:** hand-written Canvas 2D for the scope (needs speed); small SVG for gauges
- **Export:** SVG serialization to PNG for the circuit image; `jsPDF` (or `pdf-lib`) for the report; all generated client-side
- **Tests:** Vitest (unit), Playwright (end-to-end), plus golden-file tests for the compiler service

## 4. Architecture

```
React UI  ── Zustand store (project document: code, parts, pin map, settings)
   │
   ├─ Monaco editor ──► Compile client ──► Compile service ──► HEX
   │
   └─ Sim controller ──► Web Worker
                            ├─ avr8js CPU + peripherals (timers, USART, ADC, SPI, TWI)
                            ├─ Pin bus: 20 pins (D0–D13, A0–A5) with level / PWM duty / direction
                            ├─ Part models (each part reads and writes the pin bus)
                            └─ Sample recorder (typed arrays) ──► postMessage batches
                                     │
              Scope · Dashboard · Serial monitor · Part animations
```

Rules:

- The **project document** is the single source of truth (JSON, versioned with a `schemaVersion`). Save, load, share and report all derive from it.
- The worker advances the CPU by cycles, not by wall-clock guesses. Simulated time = cycles / 16,000,000. Keep a visible "real time ratio" (for example `1.0x`) and throttle to real time by default.
- Part models are pure classes with a common interface:

```ts
interface PartModel {
  id: string;
  attach(bus: PinBus): void;
  onPinChange(pin: number, level: boolean, tCycles: number): void;
  tick(tCycles: number): void;          // advance internal state
  readonly signals: SignalDef[];        // what can be graphed
  serialize(): unknown;
}
```

- Adding a new part must require only: a model file, a tile component, and one registry entry.

## 5. UI specification (match the reference image closely)

The reference image shows a **light, soft, tactile instrument-panel UI**. Reproduce this look. It must feel hand-designed, not like a generic AI dashboard.

### 5.1 Overall layout (desktop, 1440×900 baseline)

- **Top menu bar**, a single rounded pill-shaped strip floating on the pale background. Left group of text menus: `File  Find  Execute  Options  Configure  Updates  Windows  Help`. Right group: small icon buttons (arrows left/right for undo/redo, then a group of step and run icons, then up/down sort icons).
- **Left column (about 30% width): code panel.** Dark charcoal editor with rounded corners (about 12 px), light monospace text, line wrapping off, scroll. Below the editor, a **serial monitor strip** (white, rounded) showing output such as `count= 18`, with an input line and send button.
- **Right area (about 70% width): the board panel.** A large pale rounded panel (very light grey with a subtle inner shadow) containing:
  - **Center:** a top-down, detailed, illustrated **Arduino Uno** (SVG): USB-B connector, DC jack, crystal, reset button, ATmega328P, voltage regulator, capacitors, ICSP headers, **pin headers with labels** (D0–D13 top, A0–A5 and power pins bottom). Rendered in white/grey/brass with soft shadows. The board is a real SVG, not a screenshot.
  - **Tiles arranged around the board** in a grid, as in the reference: left and right columns of small tiles, top row of larger "bus" tiles, bottom row of wide tiles.
- **Tile style:** small rounded rectangles, white face, 1 px soft border, gentle drop shadow (raised look), tiny uppercase label (for example `PUSH`, `LED`, `PIEZO`), and a **pin badge** (a small outlined square showing the Arduino pin number, for example `01`, `07`, `08`). Clicking the badge opens a compact pin picker. The badge color matches the signal color on the scope.
- **Connection lines:** thin colored lines from a tile's badge to the board header pin it is bound to (as hinted by the colored bus tiles in the reference). Color per signal, hover highlights the whole path.

### 5.2 Visual tokens (put in `DESIGN.md` and in `tokens.css`; do not hardcode colors elsewhere)

- Background: `#E9ECEF` family; panel: `#F4F5F7`; tile face: `#FFFFFF`; border: `#DADDE2`
- Editor: `#1F2327` background, `#D6DAE0` text, one muted accent for keywords
- Accent (active/ON state): a single blue `#2F6BFF` used sparingly (ON toggles, selected states)
- Signal colors: a fixed 8-color accessible palette (blue, orange, green, pink, purple, gold, teal, red). Used only for pin badges, lines and graph traces
- Radii: tiles 8 px, panels 16 px, menu pill fully rounded
- Shadow: two-layer soft shadow (`0 1px 2px rgba(0,0,0,.06), 0 6px 16px rgba(20,30,50,.06)`)
- Type: a clean sans (Inter or similar) at 11–13 px for labels, **monospace for all numbers, code and values**. Labels uppercase with slight letter spacing
- Spacing grid: 4 px / 8 px. Dense, instrument-like. No oversized padding
- Motion: only functional (LED glow fade 80 ms, servo arm rotation, motor spin). No decorative animation

### 5.3 Anti-"AI look" checklist (enforce)

- No gradients on backgrounds, no glassmorphism, no purple/blue hero styling
- No emoji and no stock icon-pack look for parts. Draw part symbols as custom SVG with consistent 1.5 px strokes
- No centered marketing-style empty states. Empty states are small and instructional
- Every control has hover, active, focus-visible, disabled states
- Keyboard shortcuts are shown next to actions (`Ctrl+R` run, `Ctrl+.` stop, `Ctrl+S` save, `F` fit)

### 5.4 Responsiveness

- Min supported width 1280 px. Below that, show the code panel as a collapsible drawer and let the board panel scroll. Tablet and mobile are out of scope for v1, but show a clear "best on a laptop or larger" notice instead of a broken layout

## 6. Parts (tiles) and exact behavior

Every part is a draggable/addable tile bound to one or more Arduino pins. The "Add part" action (menu `Configure`, or `/` to search) lists parts. Allow multiple instances (the reference shows several LEDs and buttons).

| Part | Controls on tile | Behavior |
|---|---|---|
| **Push button** | ON/OFF display, mode toggle (momentary or latching), click/hold on the tile | Drives its pin. Supports `INPUT_PULLUP` and external pull-down wiring modes. Debounce-free by default with an optional bounce simulation toggle |
| **Potentiometer** (`R=1K`, value editable) | Slider, value shown | Feeds ADC channel A0–A5 with 0–5 V. Resistance value affects nothing digital; label only, unless used as divider |
| **LED** | ON/OFF indicator, color picker (red, green, yellow, blue, white) | Brightness from PWM duty or digital level. Glow effect. Optional series resistor model; warn on missing resistor with a non-blocking hint |
| **Piezo buzzer** | Waveform indicator | Detects `tone()`/`noTone()` frequency via pin toggle rate; shows frequency in Hz; optional audio output using WebAudio with a mute toggle (muted by default) |
| **Servo** | Rotating arm graphic, angle in degrees | Decodes 50 Hz PWM pulse width (1000–2000 µs, extended range clamp) from pin, works with the real `Servo` library |
| **DC motor** with encoder | Spinning rotor, RPM, encoder pin badge, direction pin | Speed from PWM duty, direction from dir pin, generates encoder pulses on its pin so `attachInterrupt` sketches (like the one in the reference) work |
| **Serial (hardware)** | `TX Chars` and `RX Chars` boxes, baud selector | Backed by USART. Shows in the serial monitor. Baud mismatch warning |
| **SoftSerial** | TX and RX char boxes, baud | Bit-banged serial on any two pins |
| **SPI slave** | 8-bit register display, data in/out | Responds to SPI transfers; shows last byte in binary |
| **I2C slave** | Address (hex), clock (100 kHz or 400 kHz), SDA/SCL badges | Configurable register-backed device; shows last address/data. Works with `Wire` |
| **Pulser** | Pulse width (µs), period (µs), waveform icons | Drives a pin with a precise pulse train |
| **Function generator** | Period (µs), waveform (square, triangle, sine) | Drives an analog-capable input with a waveform, or a digital input as a square wave |

All numeric fields validate input and show specific messages for out-of-range values.

## 7. Simulation behavior

- Compile the sketch with the compile service; on success load the HEX into avr8js and start. On failure, show errors as editor markers and in a "Build output" tab. **Never** start a stale HEX after a failed build
- Controls (menu `Execute` + toolbar): **Run, Pause, Stop, Reset, Step (single instruction), Step over (one loop iteration)**. Speed selector: 0.25x, 1x, 4x, max
- Accurate `delay()`, `millis()`, `micros()` (uses real Timer0 from the Arduino core, so no custom shortcuts)
- `analogWrite` produces PWM via Timer0/1/2, decoded as duty cycle on the pin bus
- `analogRead` uses avr8js ADC with the potentiometer or function generator voltage
- `attachInterrupt` and pin-change interrupts work (INT0 on D2, INT1 on D3)
- Detect and report: infinite tight loops that starve the UI (the worker handles this, UI stays responsive), watchdog-style "program ended" state, stack overflow signs (SP below heap)
- Resetting restores all parts to defaults and clears serial/graphs, but keeps code and wiring

## 8. Graphs, visualization and dashboard

- **Scope panel** (docked, collapsible): multi-trace Canvas plot. Add traces from any pin or part signal (pin level, PWM duty, ADC voltage, servo angle, motor RPM, serial activity). Time axis in µs/ms/s, auto-scale, pause/resume, cursors with readout, min/max decimation for long runs. Trace colors match pin badge colors
- **Dashboard panel**: configurable widgets the student chooses: digital state indicators, bar gauge for analog, RPM dial, servo angle dial, frequency and duty-cycle readouts, serial message counter. Layout persisted in the project
- Live values are **monospace**, update at most 30 fps
- Provide `Measure`: min, max, mean, RMS, frequency, duty cycle over a selected window
- The dashboard state and the scope history must be capturable for the report (section 9)

## 9. Export: image, code, report

Menu `File → Export` offers three actions, and one `Export all (.zip)`:

1. **Circuit image (PNG, plus SVG option):** renders the board, all tiles in their current state, connection lines and pin labels, with a title strip (project name, student name, date). 2x resolution. White background. Must not clip or cut tiles
2. **Code (.ino):** exact sketch text. File name = project name sanitized
3. **Report (PDF, A4):** auto-generated, in this order:
   - Cover: project title, student name, student ID, course/lab, date and time, app version
   - Objective (student-written text field, optional)
   - Circuit image
   - Components table: part, instance, bound pin, key settings
   - Pin map table
   - Source code with line numbers (monospaced, wraps correctly, paginated)
   - **Dashboard section:** snapshot images of the dashboard widgets and the scope with the trace legend, plus the measurement table (min, max, mean, frequency, duty cycle)
   - Serial output log (last 200 lines)
   - Observations/conclusion (student-written text field, optional)
   - Footer on every page: project name, page x of y
   - Before generating, a small dialog collects student name, ID, lab title, objective, and conclusion. These are remembered locally
   - `Export all` bundles `.ino`, PNG, PDF and the project `.json`

Reports must be deterministic: same project and state produces the same layout. Test with golden snapshots of page counts and text content.

## 10. Persistence and sharing (no database yet)

- Autosave the project to **IndexedDB** every few seconds and on change; restore on reload with a "Restored your last session" notice. Handle corrupted or missing data without crashing (offer to start fresh)
- `File → Save / Open` uses the project `.json` (schema versioned, with migration function)
- `File → New` and a short **Examples** list (Blink, Button + LED, Potentiometer + PWM LED, Servo sweep, Motor with encoder from the reference code, Serial echo, I2C scan). Every example must compile and run in the test suite
- Abstract storage behind a `ProjectStore` interface (`load`, `save`, `list`, `delete`) so a database/account backend can replace IndexedDB later with no UI changes

## 11. Scale and reliability (1000+ students)

- All simulation and rendering run in the **browser**, so server load is only compilation
- Compile service: stateless containers, horizontal scale, content-hash cache (Redis or in-memory plus disk), concurrency limit per instance, 15 s timeout, request size cap (64 KB), sanitization (no includes of arbitrary system paths), no network or file access from the sandbox, per-IP rate limit, health endpoint, structured logs
- Load test target: 200 concurrent compiles queue without failures (use k6 or autocannon, report results)
- Frontend must handle: tab visibility changes (pause or throttle), low-memory devices (cap trace history, ring buffers), and window resize
- Global error boundary that offers "Download my project" so no student loses work
- Version string shown in `Help → About`, plus build date

## 12. Quality bar and acceptance tests

The app is "done" only when all of these pass automatically (Playwright and Vitest):

1. Blink sketch compiles, runs, LED toggles at the correct period within 2%
2. Button + LED: clicking the button toggles the LED within one loop iteration
3. `analogWrite(9, 170)` yields about 66.7% duty (within 2%) and LED brightness matches
4. Potentiometer at 50% gives `analogRead` about 512 (±2)
5. Servo sweep sketch moves the arm 0–180 degrees smoothly
6. The reference motor + encoder sketch increments `count` through the interrupt and prints it to serial
7. Serial echo works at 9600 baud, text visible in the monitor and in the TX/RX tile
8. Compile errors show on the correct line with a readable message and block running
9. Pause, resume, reset, step all behave and the UI stays at 60 fps with the scope open
10. Exports: PNG is non-empty and shows all tiles, `.ino` matches editor text, PDF has all sections listed in section 9 and correct page numbers, zip contains four files
11. Reload restores the project; corrupted storage does not crash the app
12. Keyboard shortcuts work; focus order is logical; contrast ratio at least 4.5:1 for text
13. No console errors or unhandled promise rejections during the full test run
14. Visual regression: screenshots of the main layout stay within a small diff threshold against `reference/ui-reference.png` (add the reference image to the repo)

## 13. Repository layout

```
/apps/web            React app
/apps/compile        compile service (Node + arduino-cli, Dockerfile)
/packages/sim-core   avr8js wrapper, pin bus, part models (no UI imports)
/packages/parts      tile components and part registry
/packages/report     PDF + image export
/reference           ui-reference.png, notes
SPEC.md  DESIGN.md  AGENTS.md  DECISIONS.md  CHANGELOG.md
```

## 14. Build phases (do ONE at a time, stop and report after each)

1. **Foundations:** repo, tooling, tokens, layout shell matching the reference (menu bar, code panel, board panel, empty tiles). No logic yet. Screenshot compared with the reference
2. **Compile service + editor:** Monaco, compile client, error markers, Docker, cache, tests
3. **CPU core:** avr8js in a worker, pin bus, Run/Pause/Reset/Step, Blink working end to end
4. **Parts, batch 1:** LED, push button, potentiometer, piezo, serial + monitor, with pin pickers and connection lines
5. **Parts, batch 2:** servo, motor + encoder, SoftSerial, I2C, SPI, pulser, function generator
6. **Scope, measurements, dashboard**
7. **Persistence, examples, shortcuts, error boundary**
8. **Export:** PNG/SVG, `.ino`, PDF report, zip
9. **Hardening:** load test, accessibility pass, visual regression, cross-browser (Chrome, Edge, Firefox, Safari), performance profiling on a low-end laptop profile
10. **Final review:** run the entire acceptance list, fix everything, write the README and an instructor guide

At the end of each phase output: what was built, test results (real output), known gaps, and the next phase plan.

## 15. First task right now

Start **Phase 1 only**. Before writing code:

1. Write `DESIGN.md` from section 5 (tokens, components, states)
2. Write `AGENTS.md` with the rules from section 2 and the test commands
3. Show me the planned folder tree and the list of files you will create for Phase 1

Then build Phase 1 and give me a screenshot comparison against the reference image.

The application name is "WorkBench"