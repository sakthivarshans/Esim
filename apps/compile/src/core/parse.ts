import type { Diagnostic, Severity } from '../types.js';

// eslint-disable-next-line no-control-regex -- stripping terminal colour codes needs ESC
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

/** Remove terminal colour codes that arduino-cli may still emit. */
export function stripAnsi(text: string): string {
  return text.replace(ANSI, '');
}

/**
 * Replace any absolute path with just its file name so a response can never
 * reveal where the service keeps its build directories.
 */
export function scrubPaths(text: string): string {
  return text
    .replace(/\/tmp\/jobs\/[0-9a-fA-F-]+\/[^\s:]*/g, 'sketch.ino')
    .replace(/(?<![\w./-])\/(?:[\w.-]+\/)+[\w.-]+\.(?:ino|cpp|h|hpp|cc|c)/g, (match) =>
      match.slice(match.lastIndexOf('/') + 1)
    )
    .replace(/(?<![\w./-])\/(?:usr|opt|root|var|home)\/[\w./-]*/g, '<system>');
}

/** Map a compiler path to the name students should see. */
export function displayName(filePath: string): string {
  const clean = filePath.trim().replace(/\\/g, '/');
  if (/\.ino(\.cpp)?$/.test(clean)) return 'sketch.ino';
  return clean.slice(clean.lastIndexOf('/') + 1);
}

const DIAGNOSTIC = /^(?<file>[^:\n]+?):(?<line>\d+):(?:(?<col>\d+):)?\s*(?<sev>fatal error|error|warning|note)\s*:\s*(?<msg>.*)$/;
const CONTEXT = /^(?<file>[^:\n]+?):\s*(?<what>In function .*|In member function .*|In file included from .*|At global scope:?|At top level:?)$/;
const EXCERPT = /^\s*(?:\d+\s*\|.*|\|.*|~*\^~*.*|\d+\s+\|.*)$/;

/**
 * GCC reports a missing semicolon at the token after the mistake, usually the
 * closing brace on the next line. Students read the marker as "the problem is
 * here", so move the diagnostic up to the last real statement instead.
 */
function refineMissingSemicolon(diagnostics: Diagnostic[], sketch?: string): Diagnostic[] {
  if (!sketch) return diagnostics;
  const lines = sketch.split('\n');

  return diagnostics.map((diag) => {
    if (diag.file !== 'sketch.ino' || !/^expected ';' before/.test(diag.message)) return diag;

    const reported = lines[diag.line - 1];
    if (reported === undefined || !/^\}/.test(reported.trim())) return diag;

    for (let index = diag.line - 2; index >= 0; index -= 1) {
      const text = (lines[index] ?? '').trim();
      if (text === '' || text.startsWith('//') || text.startsWith('/*') || text.startsWith('*')) {
        continue;
      }
      return { ...diag, line: index + 1 };
    }
    return diag;
  });
}


interface Parsed {
  errors: Diagnostic[];
  warnings: Diagnostic[];
}

/**
 * Turn raw arduino-cli / GCC output into structured diagnostics.
 *
 * Multi-line material (`note:` lines, `In function …` headers and source
 * excerpts) is folded into the preceding diagnostic's `detail` so the UI can
 * show one row per real problem.
 */
export function parseCompilerOutput(raw: string, sketch?: string): Parsed {
  const text = stripAnsi(raw);
  const lines = text.split('\n');
  const errors: Diagnostic[] = [];
  const warnings: Diagnostic[] = [];
  const seen = new Set<string>();
  let pendingContext: string[] = [];
  let last: Diagnostic | null = null;
  let missingSetup = false;
  let missingLoop = false;
  let flashOverflow = false;
  let ramOverflow = false;

  const pushDetail = (target: Diagnostic, value: string) => {
    const line = scrubPaths(value.replace(/\s+$/, ''));
    if (!line.trim()) return;
    target.detail = target.detail ? `${target.detail}\n${line}` : line;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line.trim()) continue;

    if (/undefined reference to [`'`]setup['`]?/.test(line)) {
      missingSetup = true;
      continue;
    }
    if (/undefined reference to [`'`]loop['`]?/.test(line)) {
      missingLoop = true;
      continue;
    }
    if (/section [`'`]\.text['`]? will not fit in region|region [`'`]text['`]? overflowed/.test(line)) {
      flashOverflow = true;
      continue;
    }
    if (/section [`'`]\.(?:data|bss)['`]? will not fit in region|region [`'`]data['`]? overflowed/.test(line)) {
      ramOverflow = true;
      continue;
    }

    const context = CONTEXT.exec(line);
    if (context) {
      pendingContext.push(scrubPaths(context.groups?.what ?? ''));
      continue;
    }

    const match = DIAGNOSTIC.exec(line);
    if (match && match.groups) {
      const severity = match.groups.sev;
      const file = displayName(match.groups.file);
      const lineNo = Number(match.groups.line);
      const colNo = match.groups.col ? Number(match.groups.col) : 1;
      const message = scrubPaths(match.groups.msg.trim());

      if (severity === 'note') {
        if (last) pushDetail(last, `note: ${message}`);
        continue;
      }

      const diag: Diagnostic = {
        line: Number.isFinite(lineNo) && lineNo > 0 ? lineNo : 1,
        col: Number.isFinite(colNo) && colNo > 0 ? colNo : 1,
        severity: (severity === 'warning' ? 'warning' : 'error') as Severity,
        message,
        file,
      };
      if (pendingContext.length) {
        diag.detail = pendingContext.map((c) => c.trim()).join('\n');
        pendingContext = [];
      }

      const key = `${diag.file}:${diag.line}:${diag.col}:${diag.severity}:${diag.message}`;
      if (seen.has(key)) {
        last = diag;
        continue;
      }
      seen.add(key);

      if (diag.severity === 'error') errors.push(diag);
      else warnings.push(diag);
      last = diag;
      continue;
    }

    // Source excerpt or caret line that belongs to the diagnostic above.
    if (last && EXCERPT.test(line)) {
      pushDetail(last, line);
      continue;
    }

    // Anything else that still carries a location is worth surfacing.
    if (last && /^\s{2,}/.test(line)) {
      pushDetail(last, line.trim());
    }
  }

  if (missingSetup || missingLoop) {
    const friendly: Diagnostic = {
      line: 1,
      col: 1,
      severity: 'error',
      file: 'sketch.ino',
      message: 'Your sketch needs a setup() and a loop() function.',
      hint: 'Add void setup() and void loop() so the board knows what to run.',
    };
    // A linker complaint is the whole story; drop the raw link noise.
    errors.length = 0;
    errors.push(friendly);
  } else if (flashOverflow) {
    errors.length = 0;
    errors.push({
      line: 1,
      col: 1,
      severity: 'error',
      file: 'sketch.ino',
      message: "This sketch is too large for the Uno's 32 KB of flash memory.",
      hint: 'Remove large arrays, long text strings or unused functions to make room.',
    });
  } else if (ramOverflow) {
    errors.length = 0;
    errors.push({
      line: 1,
      col: 1,
      severity: 'error',
      file: 'sketch.ino',
      message: "This sketch needs more than the Uno's 2 KB of RAM.",
      hint: 'Use smaller arrays, store constant text in PROGMEM, or remove large buffers.',
    });
  }

  return { errors: refineMissingSemicolon(errors, sketch), warnings };
}
