# WorkBench — Agent Rules & Test Commands

Source: SPEC.md sections 2, 12, 14.

## Non-negotiable rules

1. **No placeholders, no `TODO`, no fake or mocked simulation output, no "left as an exercise".** Every button, menu item and control that is visible must work, or must not be shown.
2. **Never claim something works without running it.** After each phase run: type check, lint, unit tests, and Playwright smoke tests. Paste the real results.
3. **Keep files small and single-purpose (target under 300 lines).** One part = one folder.
4. **TypeScript strict mode.** No `any` unless commented with a reason.
5. **Every error path shows a specific, human message** (example: `Line 12: 'ledPin' was not declared in this scope`), never a generic `Something went wrong`.
6. **Do not add dependencies without stating why.** Prefer well-maintained ones listed in SPEC.md section 3.
7. **If a requirement is ambiguous,** pick the simplest option that satisfies the acceptance criteria, write it in `DECISIONS.md`, and continue.

## Test commands

| Command | Purpose |
|---------|---------|
| `npm run typecheck` | TypeScript strict type check |
| `npm run lint` | ESLint |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end tests |

## Acceptance tests (all must pass automatically)

1. Blink sketch compiles, runs, LED toggles at the correct period within 2%
2. Button + LED: clicking the button toggles the LED within one loop iteration
3. `analogWrite(9, 170)` yields ~66.7% duty (within 2%) and LED brightness matches
4. Potentiometer at 50% gives `analogRead` ~512 (±2)
5. Servo sweep sketch moves the arm 0–180 degrees smoothly
6. Motor + encoder sketch increments `count` through interrupt and prints to serial
7. Serial echo works at 9600 baud; text visible in monitor and TX/RX tile
8. Compile errors show on correct line with readable message and block running
9. Pause, resume, reset, step behave; UI stays at 60 fps with scope open
10. Exports: PNG non-empty and shows all tiles, `.ino` matches editor text, PDF has all sections and correct page numbers, zip contains four files
11. Reload restores project; corrupted storage does not crash app
12. Keyboard shortcuts work; focus order logical; contrast ratio ≥ 4.5:1 for text
13. No console errors or unhandled promise rejections during full test run
14. Visual regression: screenshots within diff threshold vs `reference/ui-reference.png`