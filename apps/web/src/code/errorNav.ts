import { useBuildStore } from '../state/buildStore';
import { revealLine } from './editorBridge';
import type { Diagnostic } from '../build/types';

/** Diagnostics that can be jumped to, in source order, sketch errors first. */
export function navigableDiagnostics(): Diagnostic[] {
  const state = useBuildStore.getState();
  return [...state.errors, ...state.warnings]
    .filter((diag) => diag.file === 'sketch.ino')
    .sort((a, b) => a.line - b.line || a.col - b.col);
}

let cursor = -1;

/**
 * Move to the next (direction 1) or previous (direction -1) diagnostic and
 * reveal it in the editor. Wraps around, so F8 always goes somewhere.
 */
export function gotoAdjacentDiagnostic(direction: 1 | -1): Diagnostic | null {
  const list = navigableDiagnostics();
  if (list.length === 0) {
    cursor = -1;
    return null;
  }

  cursor = cursor < 0 ? (direction === 1 ? 0 : list.length - 1) : (cursor + direction + list.length) % list.length;
  const diag = list[cursor];
  revealLine(diag.line, diag.col);
  return diag;
}

/** Called when a new build starts so the next F8 begins at the top. */
export function resetDiagnosticCursor(): void {
  cursor = -1;
}
