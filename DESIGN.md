# WorkBench — Design System

Visual tokens, component specs and control states for the WorkBench Arduino simulator UI.
Source: SPEC.md section 5 and the Phase 1 UI reference rebuild.

## 1. Visual tokens (`apps/web/src/styles/tokens.css`)

### Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-app` | `#E9ECEF` | Application background |
| `--bg-panel` | `#F3F4F6` | Board panel face |
| `--bg-tile` | `#FFFFFF` | Tile face |
| `--bg-editor` | `#1F2327` | Code editor background |
| `--bg-serial` | `#FFFFFF` | Serial strip |
| `--border` | `#DEE1E6` | Tile / panel borders |
| `--border-strong` | `#CBD0D7` | Hover borders, disabled icons |
| `--text` | `#2A2F36` | Primary text |
| `--text-muted` | `#6B7280` | Secondary labels (≥ 4.5:1 on white) |
| `--text-editor` | `#D6DAE0` | Code editor text |
| `--accent` | `#2F6BFF` | Accent fills, wires, focus rings |
| `--accent-ink` | `#1F4FD8` | Accent text (≥ 4.5:1 on white) |
| `--accent-soft` | `#E6EEFF` | Selected surfaces |

### Signal colors

Bright values paint wires and badge borders; `-ink` values paint the small badge
text so it stays above 4.5:1 on white.

| Signal | Wire token | Value | Text token | Value |
|--------|-----------|-------|------------|-------|
| 1 | `--sig-1` | `#2F6BFF` | `--sig-1-ink` | `#1F4FD8` |
| 2 | `--sig-2` | `#F2884B` | `--sig-2-ink` | `#A9501C` |
| 3 | `--sig-3` | `#2FB67C` | `--sig-3-ink` | `#177A52` |
| 4 | `--sig-4` | `#E8618C` | `--sig-4-ink` | `#B23A66` |
| 5 | `--sig-5` | `#8B5CF6` | `--sig-5-ink` | `#6A3FD1` |
| 6 | `--sig-6` | `#E3B341` | `--sig-6-ink` | `#856509` |
| 7 | `--sig-7` | `#14B8C4` | `--sig-7-ink` | `#0B7C86` |
| 8 | `--sig-8` | `#E5484D` | `--sig-8-ink` | `#B32B2F` |

### Geometry / shadows

| Token | Value | Usage |
|-------|-------|-------|
| `--r-tile` | `8px` | Tiles |
| `--r-panel` | `16px` | Board panel |
| `--r-editor` | `12px` | Code editor |
| `--r-pill` | `999px` | Menu / toolbar pills |
| `--shadow-raised` | `0 1px 2px rgba(0,0,0,.06), 0 6px 16px rgba(20,30,50,.06)` | Raised surfaces |
| `--shadow-inset` | `inset 0 1px 3px rgba(20,30,50,.06)` | Panel well |

### Type

- UI / labels: Inter (local `@fontsource/inter`, 400/500/600)
- Code, numbers, values: JetBrains Mono (local `@fontsource/jetbrains-mono`, 400/500)
- Tile labels: 10px uppercase, letter-spacing `0.06em`, `--text-muted`

### Motion

- Functional only: toggle colour fade `80ms`, meter fill `120ms`, motor spin
- `prefers-reduced-motion: reduce` disables the motor spin

## 2. Page shell

CSS Grid, 12px page padding, 12px gaps:

```
rows:   36px (menu bar) | 1fr (workspace)
columns: minmax(340px, 30%) (code + serial) | 1fr (board panel)
```

The board panel is a CSS grid cell containing flex strips: top strip, middle row
(left tile stack, board, right LED stack) and bottom strip. Only the board SVG is
absolutely positioned inside its centre cell.

## 3. Component specifications

### Menu bar

- Left menu pill: `File Find Execute Options Configure Updates Windows Help`
- Right toolbar pills: undo/redo, execution/export, sort
- All controls have hover, active, focus-visible and disabled states
- Menu items for later phases are disabled and titled "Coming in a later phase";
  `Windows → Toggle serial monitor` is live

### Code panel (left, ~30%)

- Dark editor, JetBrains Mono 12px / 18px, line numbers in the gutter
- Wraps long lines, vertical scroll
- Read-only in Phase 1; the highlighter is deterministic for screenshot fidelity

### Serial strip (under the code panel)

- 44px collapsed: `count= 18`, message input, Send, `9600`, expand chevron
- Expands to a 244px log; Send appends to the log and updates the line

### Board (686 × 534 viewBox)

- USB-B on the left edge, DC jack lower-left, reset top-left
- 16 MHz crystal, ceramic resonator, ATmega328P, ATmega16U2, two ICSP headers,
  voltage regulator, two electrolytic capacitors, status LEDs, Arduino silk
- Digital header on top: `SCL SDA AREF GND 13 12 11 10 9 8` then a gap then `7 6 5 4 3 2 1 0`
- Power / analog header on the bottom: `IOREF RESET 3V3 5V GND GND VIN` and `A0–A5`
- 25.4-unit pin pitch, labels centred on each pin

### Tile style

- White face, 1px `--border`, `--r-tile`, raised shadow
- Label left, pin badges right (bus tiles split the first badge to the left edge)
- Pin badge: 18×16 outlined square; wire colour border, `-ink` text
- Clicking a badge opens the pin picker (digital or analog list per tile type)
- Selected tile gets a 2px `--accent` inset outline
- Tiles are visual-only in Phase 1 but every control keeps local state

### Connection lines

- 1.1px signal-coloured rounded orthogonal paths in a pointer-events-none overlay
- Recomputed with `getBoundingClientRect` + `ResizeObserver` (and after fonts load)
- Only the fixed demo pins are wired: PUSH 01→D4, LED 03→D3, LED 04→D5,
  SERIAL→D0/D1, MOTOR→D9/D2/D3, I2C→A4/A5, SERVO→D8

## 4. Control states

| State | Visual treatment |
|-------|-----------------|
| Default | white surface / `--border`, `--text` or `--text-muted` text |
| Hover | `--border-strong`, subtle surface tint |
| Active / pressed | soft tint, inset ring |
| Focus-visible | 2px `--accent` ring, offset 1px |
| Disabled | `--border-strong` glyphs, opacity 0.8, `cursor: not-allowed` |

## 5. Responsiveness

- Designed at 1440×900; verified at 1280×800 and 1920×1080
- Below 1280px the layout keeps its 1280px minimum and shows the pill
  "Best on a laptop or larger screen"

## 6. Compile and diagnostics (Phase 2)

### Code editor

The panel keeps the Phase 1 dark surface (`--bg-editor`), 12px JetBrains Mono
and 18px line height. Monaco supplies the text; the gutter stays 42px wide with
line numbers, and the glyph margin stays off.

| Diagnostic | Treatment |
|-----------|-----------|
| Error | `rgba(229, 72, 77, 0.12)` full-line tint, 6px red dot at the far right edge, red squiggle from the marker |
| Warning | 6px amber dot at the far right edge, amber squiggle; no line tint |

Markers clear on a new compile and on any edit that touches their line. Hovering
a marker shows the message followed by the friendly hint.

### Build Output drawer

| State | Height | Content |
|-------|--------|---------|
| Collapsed | 28px | 6px state dot, one-line status, Copy, chevron |
| Expanded | 220px | the same bar, a memory-usage row, and a monospace diagnostics list |

The drawer sits between the code panel and the serial card and expands upward
over 120ms. At 1280×800 the serial card stays fully visible in both states.

Status text:

| Status | Text |
|--------|------|
| `idle` | `Not compiled` |
| `compiling` | `Compiling…` |
| `success` | `Compiled · 924 bytes (2%) flash · 9 bytes (0%) RAM` (plus `· cached`) |
| `failed` | `2 errors, 1 warning` |
| `stale` | `Code changed since last build` |
| `error` | the human message, e.g. `Cannot reach the compile server. Check your connection.` |

State dot colours: grey idle, amber stale, green success, red failed/error,
accent blue while compiling. The same dot appears at the bottom-right of the
Compile button.

Memory bars are 56×4px. Green up to 80%, amber above 80%, red above 95%.

### Compile button

A check-mark icon heads the run-group pill, tooltip `Compile  Ctrl+B`. While a
build runs the icon is replaced by a 12px CSS spinner and the button stays
clickable: a second press cancels the first build and starts a new one.

