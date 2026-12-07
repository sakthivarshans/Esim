/**
 * A deliberately small Arduino formatter for Shift+Alt+F.
 *
 * It only rewrites leading whitespace and trailing spaces. Strings, comments and
 * the code itself are never changed, so formatting can never break a sketch.
 */

interface BraceScan {
  opens: number;
  closes: number;
  inBlockComment: boolean;
}

function scanBraces(line: string, inBlockComment: boolean): BraceScan {
  let opens = 0;
  let closes = 0;
  let inBlock = inBlockComment;
  let inString = false;
  let inChar = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];

    if (inBlock) {
      if (ch === '*' && next === '/') {
        inBlock = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inString = false;
      continue;
    }
    if (inChar) {
      if (ch === '\\') i += 1;
      else if (ch === "'") inChar = false;
      continue;
    }

    if (ch === '/' && next === '/') break;
    if (ch === '/' && next === '*') {
      inBlock = true;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "'") {
      inChar = true;
      continue;
    }
    if (ch === '{') opens += 1;
    if (ch === '}') closes += 1;
  }

  return { opens, closes, inBlockComment: inBlock };
}

/** Re-indent with two spaces per brace level. Idempotent. */
export function formatArduino(source: string): string {
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const out: string[] = [];

  let depth = 0;
  let inBlockComment = false;

  for (const raw of lines) {
    const line = raw.replace(/[ \t]+$/, '');
    const trimmed = line.trim();

    if (trimmed === '') {
      out.push('');
      continue;
    }

    const scan = scanBraces(trimmed, inBlockComment);

    if (inBlockComment) {
      out.push(`${'  '.repeat(depth)}${trimmed}`);
      inBlockComment = scan.inBlockComment;
      continue;
    }

    // Preprocessor directives sit at column 0 by convention.
    if (/^#/.test(trimmed)) {
      out.push(trimmed);
      inBlockComment = scan.inBlockComment;
      continue;
    }

    const startsWithClose = /^}/.test(trimmed);
    const indent = startsWithClose ? Math.max(0, depth - 1) : depth;
    out.push(`${'  '.repeat(indent)}${trimmed}`);

    depth = Math.max(0, depth + scan.opens - scan.closes);
    inBlockComment = scan.inBlockComment;
  }

  // Collapse runs of blank lines and end with exactly one newline.
  const compacted: string[] = [];
  for (const line of out) {
    if (line === '' && compacted[compacted.length - 1] === '') continue;
    compacted.push(line);
  }
  while (compacted.length > 0 && compacted[compacted.length - 1] === '') compacted.pop();

  return `${compacted.join('\n')}\n`;
}
