/**
 * Tiny bridge between the Build Output drawer and the Monaco instance.
 * Avoids threading editor handles through React context for one call.
 */

type Reveal = (line: number, col?: number) => void;

let reveal: Reveal | null = null;

export function registerEditorReveal(handler: Reveal): () => void {
  reveal = handler;
  return () => {
    if (reveal === handler) reveal = null;
  };
}

/** Move the caret to a 1-based line/column and scroll it into view. */
export function revealLine(line: number, col = 1): void {
  reveal?.(line, col);
}

/** Used by tests and the drawer to know whether an editor is mounted. */
export function hasEditor(): boolean {
  return reveal !== null;
}
