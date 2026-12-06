# WorkBench — Decision Log

Format:
- YYYY-MM-DD: <topic> — <decision> — <reason>

- 2026-12-05: Phase 1 layout source — Build against the inline 827×533 reference image supplied in the rebuild prompt, because `reference/ui-reference.png` is not present in the repo. — The image file is an acceptance input, not a build artifact; when it is added, `npm run overlay` produces the 50% comparison.
- 2026-12-05: Code panel renderer — Use a deterministic read-only C++ highlighter for Phase 1 instead of mounting Monaco. — Phase 1 is a visual rebuild with a fixed demo sketch; the highlighter guarantees local fonts, identical colors in screenshots, no CDN/worker dependency and zero console noise. Monaco (already installed) replaces it when editing lands in the editor phase.
- 2026-12-05: Tile behaviour in Phase 1 — Tiles are visual-only but every visible control keeps local UI state (toggle, mode, slider, waveform, pin picker, baud select). — Matches the rebuild prompt: simulation wiring/compilation is a later phase, but AGENTS.md rule 1 forbids dead controls.
- 2026-12-05: Demo wiring — Only the fixed demo pins draw connection lines: PUSH 01→D4, LED 03→D3, LED 04→D5, SERIAL→D0/D1, MOTOR→D9/D2/D3, I2C→A4/A5, SERVO→D8. — The prompt fixes these connections; other pin badges are bindable but unwired so the board stays readable.
- 2026-12-05: Board panel composition — CSS flex rows inside the board panel rather than a CSS grid, because the board must stay centred while tile strips reflow. — The prompt requires CSS grid for the page shell (menu / left column / board) and forbids absolute positioning except the board SVG; the tile strips are flex rows inside that grid cell.
- 2026-12-05: Transport controls — Undo/redo, step and export buttons stay visible but `disabled` in Phase 1. — They match the reference toolbar and are honestly unavailable; enabling them without a compiler would be fake output.
- 2026-12-05: Sub-1280px screens — Show the "Best on a laptop or larger screen" pill and keep the 1280px layout scrollable instead of reflowing. — The prompt only requires a hint below 1280px; a reflow would diverge from the reference.
- 2026-12-05: Fonts — Bundle Inter and JetBrains Mono with `@fontsource` instead of a CDN. — Local fonts keep the app offline-capable and make screenshots deterministic in Playwright.
- 2026-12-05: Signal colours — Keep the bright signal palette for wires/borders and add darker `-ink` variants for small badge/label text. — The bright palette fails 4.5:1 as text; the ink variants keep the design recognisable while meeting acceptance test 12.
