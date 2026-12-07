/**
 * Static scan of preprocessor directives before a sketch reaches arduino-cli.
 *
 * Compiler error messages echo source text back to the client, so an
 * `#include </etc/passwd>` would turn a compile error into a file-disclosure
 * bug. Everything here exists to make that impossible.
 */

/** Headers a student may include. Anything else is rejected. */
export const ALLOWED_INCLUDES: readonly string[] = [
  'Arduino.h',
  'Servo.h',
  'Wire.h',
  'SPI.h',
  'SoftwareSerial.h',
  'EEPROM.h',
  'avr/io.h',
  'avr/interrupt.h',
  'avr/pgmspace.h',
  'avr/sleep.h',
  'avr/wdt.h',
  'math.h',
  'stdlib.h',
  'string.h',
  'stdint.h',
  'stdio.h',
  'util/delay.h',
];

/** `#pragma` families that only affect diagnostics or layout, never file access. */
const ALLOWED_PRAGMA = [
  'once',
  'pack',
  'region',
  'endregion',
  'mark',
  'message',
  'GCC diagnostic',
  'GCC poison',
  'GCC system_header',
];

export interface IncludeViolation {
  line: number;
  /** The offending directive, trimmed and truncated for the response. */
  directive: string;
  reason: string;
}

export interface ScanResult {
  ok: boolean;
  violation?: IncludeViolation;
}

/**
 * Join backslash-continued lines the way the C preprocessor does, keeping a map
 * from logical line index back to the original 1-based line number so reported
 * errors still point at what the student typed.
 */
export function spliceContinuations(raw: string): { text: string; lineMap: number[] } {
  const physical = raw.split('\n');
  const lineMap: number[] = [];
  let text = '';
  let buffer = '';
  let startLine = 1;

  for (let i = 0; i < physical.length; i += 1) {
    const line = physical[i];
    if (buffer === '') startLine = i + 1;

    // A trailing backslash splices the next physical line onto this one.
    if (/\\[ \t]*$/.test(line)) {
      buffer += line.replace(/\\[ \t]*$/, '');
      continue;
    }

    buffer += line;
    lineMap.push(startLine);
    text += `${buffer}\n`;
    buffer = '';
  }

  if (buffer !== '') {
    lineMap.push(startLine);
    text += `${buffer}\n`;
  }

  return { text, lineMap };
}

/**
 * Replace comments with spaces, preserving newlines and string literals so that
 * `//` inside a string is not mistaken for a comment and line numbers stay put.
 */
export function stripComments(src: string): string {
  let out = '';
  let i = 0;
  let state: 'code' | 'line' | 'block' | 'string' | 'char' = 'code';

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'block';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '"') state = 'string';
      else if (ch === "'") state = 'char';
      out += ch;
      i += 1;
      continue;
    }

    if (state === 'line') {
      if (ch === '\n') {
        state = 'code';
        out += ch;
      } else {
        out += ' ';
      }
      i += 1;
      continue;
    }

    if (state === 'block') {
      if (ch === '*' && next === '/') {
        state = 'code';
        out += '  ';
        i += 2;
        continue;
      }
      out += ch === '\n' ? '\n' : ' ';
      i += 1;
      continue;
    }

    // string or char literal
    if (ch === '\\') {
      out += ch + (next ?? '');
      i += 2;
      continue;
    }
    if ((state === 'string' && ch === '"') || (state === 'char' && ch === "'")) state = 'code';
    if (ch === '\n') state = 'code'; // unterminated literal: recover at end of line
    out += ch;
    i += 1;
  }

  return out;
}

function truncate(text: string, max = 80): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function isAbsolutePath(name: string): boolean {
  return name.startsWith('/') || name.startsWith('\\') || /^[A-Za-z]:/.test(name);
}

function checkIncludeArg(arg: string): { reason?: string; name?: string } {
  const value = arg.trim();

  if (value.startsWith('"')) {
    return { reason: 'Quoted includes are not allowed. Use angle brackets, for example #include <Servo.h>.' };
  }
  if (value === '') {
    return { reason: 'This #include has no header name.' };
  }
  if (!value.startsWith('<')) {
    // `#include HEADER` or `#include something.h` built from a macro.
    return {
      reason:
        'Only a plain #include <name.h> line is allowed. Includes built from macros cannot be checked.',
    };
  }

  const close = value.indexOf('>');
  if (close === -1) {
    return { reason: 'This #include is missing its closing >.' };
  }
  const trailing = value.slice(close + 1).trim();
  if (trailing !== '') {
    return { reason: 'Unexpected text after the header name in this #include.' };
  }

  const name = value.slice(1, close).trim();
  if (name === '') return { reason: 'This #include has an empty header name.' };
  if (name.includes('..')) {
    return { reason: `"${name}" tries to reach outside the sketch folder.` };
  }
  if (isAbsolutePath(name)) {
    return { reason: `"${name}" is an absolute path. Only the standard Arduino headers are allowed.` };
  }
  if (!ALLOWED_INCLUDES.includes(name)) {
    return {
      reason: `"${name}" is not available. Allowed headers: ${ALLOWED_INCLUDES.join(', ')}.`,
    };
  }
  return { name };
}

function checkPragma(arg: string): string | undefined {
  const value = arg.trim().toLowerCase();
  const allowed = ALLOWED_PRAGMA.some((prefix) => value.startsWith(prefix.toLowerCase()));
  if (allowed) return undefined;
  return `#pragma ${truncate(arg, 40)} is not allowed. Supported pragmas: ${ALLOWED_PRAGMA.join(', ')}.`;
}

/** Scan a normalised sketch for directives that could break out of the sandbox. */
export function scanIncludes(sketch: string): ScanResult {
  const { text, lineMap } = spliceContinuations(sketch.replace(/^\uFEFF/, ''));
  const stripped = stripComments(text);
  const lines = stripped.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // `%:` is the standard digraph for `#`.
    const match = /^[ \t]*(?:#|%:)[ \t]*([A-Za-z_][A-Za-z0-9_]*)([\s\S]*)$/.exec(line);
    if (!match) continue;

    const directive = match[1].toLowerCase();
    const arg = match[2];
    const originalLine = lineMap[i] ?? i + 1;
    const shown = truncate(`#${match[1]}${arg}`);

    if (directive === 'include' || directive === 'include_next' || directive === 'import') {
      const verdict = checkIncludeArg(arg);
      if (verdict.reason) {
        return {
          ok: false,
          violation: { line: originalLine, directive: shown, reason: verdict.reason },
        };
      }
      continue;
    }

    if (directive === 'pragma') {
      const reason = checkPragma(arg);
      if (reason) {
        return { ok: false, violation: { line: originalLine, directive: shown, reason } };
      }
      continue;
    }

    if (directive === 'line') {
      return {
        ok: false,
        violation: {
          line: originalLine,
          directive: shown,
          reason: '#line would make compiler errors point at the wrong line. Remove it.',
        },
      };
    }
  }

  return { ok: true };
}
