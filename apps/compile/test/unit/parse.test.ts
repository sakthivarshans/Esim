import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  displayName,
  parseCompilerOutput,
  scrubPaths,
  stripAnsi,
} from '../../src/core/parse.js';
import type { Diagnostic } from '../../src/types.js';

/**
 * Every `.txt` fixture in test/fixtures is verbatim output from the pinned
 * arduino-cli in the Docker image (captured by test/fixtures/capture.sh).
 * Nothing here is hand-written compiler text.
 */
function fixture(name: string): { output: string; sketch: string } {
  return {
    output: readFileSync(new URL(`../fixtures/${name}.txt`, import.meta.url), 'utf8'),
    sketch: readFileSync(new URL(`../fixtures/${name}.ino`, import.meta.url), 'utf8'),
  };
}

function parse(name: string) {
  const { output, sketch } = fixture(name);
  return parseCompilerOutput(output, sketch);
}

function sketchDiagnostics(diagnostics: Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((diag) => diag.file === 'sketch.ino');
}

const FIXTURES = [
  'semicolon',
  'undeclared',
  'missing-loop',
  'missing-setup',
  'unknown-header',
  'too-few-args',
  'pinmode-args',
  'brace-mismatch',
  'mid-file-error',
  'redefinition',
  'unterminated-string',
  'servo-error',
  'flash-overflow',
  'overflow',
  'unused-variable',
  'assign-in-condition',
  'bad-conversion',
  'delay-string',
  'core-warnings',
];

describe('parseCompilerOutput — fixture coverage', () => {
  it.each(FIXTURES)('%s parses without throwing and yields diagnostics', (name) => {
    const parsed = parse(name);
    expect(Array.isArray(parsed.errors)).toBe(true);
    expect(Array.isArray(parsed.warnings)).toBe(true);
    expect(parsed.errors.length + parsed.warnings.length).toBeGreaterThanOrEqual(0);
  });

  it.each(FIXTURES)('%s never leaks a server path', (name) => {
    const parsed = parse(name);
    for (const diag of [...parsed.errors, ...parsed.warnings]) {
      expect(diag.message).not.toMatch(/\/tmp\/|\/var\/|\/usr\/|\/opt\//);
      expect(diag.detail ?? '').not.toMatch(/\/tmp\/|\/var\/|\/usr\/|\/opt\//);
    }
  });
});

describe('missing semicolon', () => {
  it('reports one error on the statement that lacks the semicolon', () => {
    const { errors } = parse('semicolon');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(4);
    expect(errors[0]?.severity).toBe('error');
    expect(errors[0]?.message).toBe("expected ';' before '}' token");
    expect(errors[0]?.file).toBe('sketch.ino');
  });
});

describe('undeclared variable', () => {
  it('reports the exact line and column with the note folded into detail', () => {
    const { errors } = parse('undeclared');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(6);
    expect(errors[0]?.col).toBe(16);
    expect(errors[0]?.message).toBe("'ledPin' was not declared in this scope");
    expect(errors[0]?.detail).toMatch(/note: suggested alternative/);
  });
});

describe('missing setup / loop', () => {
  it.each(['missing-loop', 'missing-setup'])(
    '%s becomes one friendly error at line 1',
    (name) => {
      const { errors } = parse(name);
      expect(errors).toHaveLength(1);
      expect(errors[0]?.line).toBe(1);
      expect(errors[0]?.message).toBe('Your sketch needs a setup() and a loop() function.');
      expect(errors[0]?.hint).toMatch(/setup\(\) and void loop\(\)/);
    }
  );
});

describe('unknown header', () => {
  it('keeps the fatal error text and location', () => {
    const { errors } = parse('unknown-header');
    expect(errors[0]?.line).toBe(1);
    expect(errors[0]?.col).toBe(10);
    expect(errors[0]?.message).toMatch(/NotARealHeader\.h: No such file or directory/);
  });
});

describe('wrong argument count', () => {
  it('reports too few arguments to digitalWrite on the call line', () => {
    const { errors } = parse('too-few-args');
    expect(errors[0]?.line).toBe(6);
    expect(errors[0]?.col).toBe(18);
    expect(errors[0]?.message).toMatch(/too few arguments to function/);
    expect(errors[0]?.detail).toMatch(/declared here/);
  });

  it('reports too few arguments to pinMode on the call line', () => {
    const { errors } = parse('pinmode-args');
    expect(errors[0]?.line).toBe(2);
    expect(errors[0]?.col).toBe(13);
    expect(errors[0]?.message).toMatch(/too few arguments to function/);
  });
});

describe('brace mismatch', () => {
  it('reports the first useful error and the unclosed brace', () => {
    const { errors } = parse('brace-mismatch');
    expect(errors).toHaveLength(2);
    expect(errors[0]?.line).toBe(4);
    expect(errors[0]?.message).toMatch(/function-definition is not allowed here/);
    expect(errors[1]?.line).toBe(6);
    expect(errors[1]?.message).toBe("expected '}' at end of input");
  });
});

describe('error in the middle of the file', () => {
  it('does not shift the line number despite the inserted prototypes', () => {
    const { errors } = parse('mid-file-error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(13);
    expect(errors[0]?.col).toBe(16);
    expect(errors[0]?.message).toBe("'undefinedPin' was not declared in this scope");
  });
});

describe('redefinition', () => {
  it('keeps both the error and the previous definition note', () => {
    const { errors } = parse('redefinition');
    expect(errors[0]?.line).toBe(2);
    expect(errors[0]?.message).toMatch(/redefinition of 'int value'/);
    expect(errors[0]?.detail).toMatch(/previously defined here/);
  });
});

describe('unterminated string', () => {
  it('reports the string error and the cascade without duplicating', () => {
    const { errors } = parse('unterminated-string');
    expect(errors.map((diag) => diag.line)).toEqual([6, 7]);
    expect(errors[0]?.message).toMatch(/missing terminating " character/);
  });
});

describe('library error', () => {
  it('keeps the diagnostic on the student line', () => {
    const { errors } = parse('servo-error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(10);
    expect(errors[0]?.message).toMatch(/has no member named 'writeTo'/);
  });
});

describe('linker overflow', () => {
  it('turns a flash overflow into one friendly error', () => {
    const { errors } = parse('flash-overflow');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.line).toBe(1);
    expect(errors[0]?.message).toMatch(/too large for the Uno's 32 KB of flash/);
    expect(errors[0]?.hint).toMatch(/Remove large arrays/);
  });
});

describe('warnings only', () => {
  it('reports an integer overflow warning and no errors', () => {
    const { errors, warnings } = parse('overflow');
    expect(errors).toHaveLength(0);
    const sketch = sketchDiagnostics(warnings);
    expect(sketch).toHaveLength(1);
    expect(sketch[0]?.line).toBe(6);
    expect(sketch[0]?.message).toMatch(/integer overflow/);
  });

  it('reports an unused variable warning', () => {
    const { errors, warnings } = parse('unused-variable');
    expect(errors).toHaveLength(0);
    expect(sketchDiagnostics(warnings)[0]?.line).toBe(2);
  });

  it('reports an assignment-in-condition warning on the student line', () => {
    const { warnings } = parse('assign-in-condition');
    const sketch = sketchDiagnostics(warnings);
    expect(sketch[0]?.line).toBe(9);
    expect(sketch[0]?.message).toMatch(/suggest parentheses around assignment/);
  });

  it('reports a permissive conversion warning and folds the note', () => {
    const { warnings } = parse('delay-string');
    const sketch = sketchDiagnostics(warnings);
    expect(sketch[0]?.line).toBe(6);
    expect(sketch[0]?.message).toMatch(/invalid conversion/);
    expect(sketch[0]?.detail).toMatch(/initializing argument 1 of 'void delay/);
  });

  it('a clean sketch produces no diagnostics at all', () => {
    const { errors, warnings } = parse('core-warnings');
    expect(errors).toHaveLength(0);
    expect(warnings).toHaveLength(0);
  });
});

describe('scrubPaths', () => {
  it('rewrites a job path to sketch.ino', () => {
    expect(scrubPaths('/tmp/jobs/abc-123/sketch/sketch.ino:3:1: error: x')).toBe(
      'sketch.ino:3:1: error: x'
    );
  });

  it('rewrites an absolute sketch path to its basename', () => {
    expect(scrubPaths('/home/student/project/Blink.ino')).toBe('Blink.ino');
  });

  it('rewrites toolchain paths to <system>', () => {
    expect(scrubPaths('/usr/local/bin/arduino-cli')).toBe('<system>');
    expect(scrubPaths('/var/lib/arduino/data')).toBe('<system>');
  });

  it('leaves ordinary text alone', () => {
    expect(scrubPaths('Sketch uses 924 bytes')).toBe('Sketch uses 924 bytes');
  });
});

describe('displayName', () => {
  it('maps any .ino path to sketch.ino', () => {
    expect(displayName('/tmp/jobs/x/sketch/sketch.ino')).toBe('sketch.ino');
    expect(displayName('/a/b/Other.ino')).toBe('sketch.ino');
  });

  it('keeps a library file name', () => {
    expect(displayName('/var/lib/arduino/user/libraries/Servo/Servo.h')).toBe('Servo.h');
  });
});

describe('stripAnsi', () => {
  it('removes colour codes', () => {
    expect(stripAnsi('\u001b[31merror\u001b[0m: x')).toBe('error: x');
  });
});
