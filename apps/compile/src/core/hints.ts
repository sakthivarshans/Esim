import type { Diagnostic } from '../types.js';

/**
 * Friendly second-line explanations for the mistakes students actually make.
 * The compiler's own wording always stays the primary message.
 */

function quotedIdentifier(message: string): string | undefined {
  const match = /'([A-Za-z_]\w*)'/.exec(message);
  return match?.[1];
}

function isFunctionCall(sketch: string | undefined, name: string): boolean {
  if (!sketch) return false;
  // Called directly, or passed by name as an interrupt handler.
  return (
    new RegExp(`\\b${name}\\s*\\(`).test(sketch) ||
    new RegExp(`attachInterrupt\\s*\\([^)]*\\b${name}\\b`).test(sketch)
  );
}

/** Map one compiler message onto a short, actionable hint. */
export function hintFor(message: string, sketch?: string): string | undefined {
  const msg = message.trim();
  const id = quotedIdentifier(msg);

  if (/was not declared in this scope|has not been declared/.test(msg) && id) {
    if (isFunctionCall(sketch, id)) {
      return `Define ${id}() above the line that calls it, and check the spelling.`;
    }
    return `Declare it before use, for example: const int ${id} = 13;`;
  }
  if (/is not a function/.test(msg) && id) {
    return `${id} is a variable, not a function. Only functions can be called with ().`;
  }

  // Signature-shaped mistakes that GCC reports as a conversion or arity error.
  const namedFunction = /function '([^']+)'/.exec(msg)?.[1];
  if (
    /const char\*|char \[/.test(msg) &&
    /delay\s*\(/.test(sketch ?? '') &&
    (!namedFunction || /delay/.test(namedFunction))
  ) {
    return 'delay() takes a number of milliseconds, for example: delay(1000). Remove the quotes.';
  }
  if (
    /too few arguments|invalid conversion/.test(msg) &&
    /pinMode\s*\(/.test(sketch ?? '') &&
    (!namedFunction || /pinMode/.test(namedFunction))
  ) {
    return 'pinMode needs two arguments, for example: pinMode(13, OUTPUT).';
  }

  if (/expected ';' before|expected ';' at end of input/.test(msg)) {
    return 'Add a semicolon at the end of the previous statement.';
  }
  if (/expected '}' at end of input/.test(msg)) {
    return 'A { is never closed. Check that every { has a matching }.';
  }
  if (/expected '\{' at end of input/.test(msg)) {
    return 'A function is missing its opening {.';
  }
  if (/expected constructor, destructor, or type conversion/.test(msg)) {
    return 'Give the function a return type, for example: void setup() { }.';
  }
  if (/cannot convert .* to .* in (?:assignment|initialization)|invalid conversion from/.test(msg)) {
    return 'The value on the right does not fit the variable on the left. Check types and quotes.';
  }
  if (/suggest parentheses around assignment used as truth value/.test(msg)) {
    return 'Use == to compare two values. A single = assigns instead of comparing.';
  }
  if (/too few arguments to function/.test(msg)) {
    return namedFunction
      ? `This call is missing arguments. Check the signature: ${namedFunction}.`
      : 'This call is missing arguments. Check the function signature.';
  }
  if (/too many arguments to function/.test(msg)) {
    return 'This call passes more arguments than the function accepts.';
  }
  if (/integer overflow in expression|overflow in constant expression|large integer implicitly truncated/.test(
    msg
  )) {
    return 'This number is too large for its type. Use a long or a smaller value.';
  }
  if (/division by zero/.test(msg)) {
    return 'The compiler sees a division by a constant zero.';
  }
  if (/redefinition of/.test(msg)) {
    return 'Something with this name is already defined. Rename one of them.';
  }
  if (/missing terminating " character|missing terminating ' character/.test(msg)) {
    return 'A quote is not closed. Every " and \' needs a matching partner on the same line.';
  }

  return undefined;
}

/** Attach hints to parsed diagnostics. */
export function applyHints(diagnostics: Diagnostic[], sketch?: string): Diagnostic[] {
  return diagnostics.map((diag) => {
    const hint = hintFor(diag.message, sketch);
    return hint ? { ...diag, hint } : diag;
  });
}

/**
 * Static checks that do not need the compiler. Kept deliberately small: a
 * warning is only emitted when the code clearly cannot work as written.
 */
export function staticWarnings(sketch: string): Diagnostic[] {
  const warnings: Diagnostic[] = [];
  const usesSerial = /\bSerial\s*\.\s*(print|println|write|read|available)\b/.test(sketch);
  const hasBegin = /\bSerial\s*\.\s*begin\s*\(/.test(sketch);

  if (usesSerial && !hasBegin) {
    const lines = sketch.split('\n');
    const index = lines.findIndex((line) => /\bSerial\s*\.\s*(print|println|write)/.test(line));
    warnings.push({
      line: index >= 0 ? index + 1 : 1,
      col: 1,
      severity: 'warning',
      file: 'sketch.ino',
      message: 'Serial is used but Serial.begin() is never called.',
      hint: 'Add Serial.begin(9600); in setup(), or nothing will reach the serial monitor.',
    });
  }

  return warnings;
}
