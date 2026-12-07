import { describe, expect, it } from 'vitest';
import {
  ALLOWED_INCLUDES,
  scanIncludes,
  spliceContinuations,
  stripComments,
} from '../../src/core/includes.js';

const wrap = (body: string) => `void setup() {\n${body}\n}\nvoid loop() {}\n`;

describe('scanIncludes — allowed', () => {
  it.each(ALLOWED_INCLUDES)('accepts %s', (header) => {
    expect(scanIncludes(`#include <${header}>\nvoid setup(){}\nvoid loop(){}`).ok).toBe(true);
  });

  it('accepts a sketch with no includes', () => {
    expect(scanIncludes('void setup(){}\nvoid loop(){}').ok).toBe(true);
  });

  it('accepts spacing variants of the directive', () => {
    expect(scanIncludes('#  include   <Servo.h>\nvoid setup(){}').ok).toBe(true);
    expect(scanIncludes('#\tinclude\t<Wire.h>\nvoid setup(){}').ok).toBe(true);
  });

  it('ignores includes that only appear inside comments', () => {
    const sketch = `// #include </etc/passwd>\n/* #include "../../secret" */\nvoid setup(){}\nvoid loop(){}`;
    expect(scanIncludes(sketch).ok).toBe(true);
  });

  it('ignores an include-looking string literal', () => {
    const sketch = `${wrap('const char* s = "#include </etc/passwd>";')}`;
    expect(scanIncludes(sketch).ok).toBe(true);
  });
});

describe('scanIncludes — rejections', () => {
  it('rejects an absolute system path and names the line', () => {
    const result = scanIncludes('#include "/etc/passwd"\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.line).toBe(1);
    expect(result.violation?.reason).toMatch(/Quoted includes are not allowed/);
  });

  it('rejects a quoted include even when the header is harmless', () => {
    const result = scanIncludes('#include "Servo.h"\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/Quoted includes/);
  });

  it('rejects parent-directory traversal', () => {
    const result = scanIncludes('#include <../../x.h>\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/outside the sketch folder/);
  });

  it('rejects a traversal hidden behind angle brackets with a leading slash', () => {
    const result = scanIncludes('#include </etc/shadow>\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/absolute path/);
  });

  it('rejects a header that is not on the allowlist', () => {
    const result = scanIncludes('#include <SomeVendorThing.h>\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/not available/);
  });

  it('rejects a macro-built include that evades a naive scanner', () => {
    const sketch = '#define HDR </etc/passwd>\n#include HDR\nvoid setup(){}';
    const result = scanIncludes(sketch);
    expect(result.ok).toBe(false);
    expect(result.violation?.line).toBe(2);
    expect(result.violation?.reason).toMatch(/macro|plain #include/);
  });

  it('rejects an include split across a line continuation', () => {
    const sketch = '#inc\\\nlude </etc/passwd>\nvoid setup(){}';
    const result = scanIncludes(sketch);
    expect(result.ok).toBe(false);
    expect(result.violation?.line).toBe(1);
  });

  it('rejects an include hidden behind a block comment between tokens', () => {
    const result = scanIncludes('#include/* gap */</etc/passwd>\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/absolute path/);
  });

  it('rejects the %: digraph form of the directive', () => {
    const result = scanIncludes('%:include </etc/passwd>\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/absolute path/);
  });

  it('rejects #include_next with a forbidden target', () => {
    const result = scanIncludes('#include_next </etc/passwd>\nvoid setup(){}');
    expect(result.ok).toBe(false);
  });

  it('rejects an include with no header name', () => {
    expect(scanIncludes('#include\nvoid setup(){}').ok).toBe(false);
  });

  it('rejects trailing junk after the header name', () => {
    expect(scanIncludes('#include <Servo.h> garbage\nvoid setup(){}').ok).toBe(false);
  });

  it('rejects an unterminated angle bracket', () => {
    expect(scanIncludes('#include <Servo.h\nvoid setup(){}').ok).toBe(false);
  });

  it('reports the line of a rejection inside the middle of a sketch', () => {
    const sketch = ['// header', 'void setup() {', '  pinMode(13, OUTPUT);', '}', '#include </etc/passwd>'].join(
      '\n'
    );
    const result = scanIncludes(sketch);
    expect(result.ok).toBe(false);
    expect(result.violation?.line).toBe(5);
  });
});

describe('scanIncludes — pragma handling', () => {
  it('allows pragmas that only affect diagnostics or layout', () => {
    for (const pragma of ['once', 'pack(1)', 'GCC diagnostic ignored "-Wall"', 'message "hi"']) {
      expect(scanIncludes(`#pragma ${pragma}\nvoid setup(){}`).ok).toBe(true);
    }
  });

  it('rejects an unknown pragma', () => {
    const result = scanIncludes('#pragma GCC optimize("O0")\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/not allowed/);
  });

  it('rejects #line because it would move error positions', () => {
    const result = scanIncludes('#line 1 "elsewhere.ino"\nvoid setup(){}');
    expect(result.ok).toBe(false);
    expect(result.violation?.reason).toMatch(/wrong line/);
  });
});

describe('spliceContinuations', () => {
  it('joins backslash-continued lines and keeps a line map', () => {
    const { text, lineMap } = spliceContinuations('a\\\nb\nc');
    expect(text).toBe('ab\nc\n');
    expect(lineMap).toEqual([1, 3]);
  });

  it('handles a trailing backslash on the last line', () => {
    const { text } = spliceContinuations('a\\');
    expect(text).toBe('a\n');
  });
});

describe('stripComments', () => {
  it('replaces comments with spaces but keeps newlines and offsets', () => {
    const source = 'int a; // note\nint b;';
    const stripped = stripComments(source);
    expect(stripped.length).toBe(source.length);
    expect(stripped.split('\n').length).toBe(2);
    expect(stripped).not.toContain('note');
  });

  it('does not treat // inside a string as a comment', () => {
    const stripped = stripComments('const char* u = "http://x";');
    expect(stripped).toContain('http://x');
  });

  it('recovers from an unterminated block comment', () => {
    expect(() => stripComments('/* never closed')).not.toThrow();
  });
});
