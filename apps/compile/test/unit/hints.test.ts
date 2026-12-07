import { describe, expect, it } from 'vitest';
import { applyHints, hintFor, staticWarnings } from '../../src/core/hints.js';

describe('hintFor', () => {
  it('explains an undeclared variable with an example declaration', () => {
    const hint = hintFor("'ledPin' was not declared in this scope");
    expect(hint).toBe('Declare it before use, for example: const int ledPin = 13;');
  });

  it('explains an undeclared function differently from an undeclared variable', () => {
    const hint = hintFor("'wheelIsr' was not declared in this scope", 'attachInterrupt(0, wheelIsr, CHANGE);');
    expect(hint).toMatch(/Define wheelIsr\(\) above/);
  });

  it('explains a missing semicolon', () => {
    expect(hintFor("expected ';' before '}' token")).toMatch(/semicolon/);
  });

  it('explains a missing closing brace', () => {
    expect(hintFor("expected '}' at end of input")).toMatch(/never closed/);
  });

  it('explains a missing opening brace', () => {
    expect(hintFor("expected '{' at end of input")).toMatch(/opening \{/);
  });

  it('explains a call to a variable', () => {
    expect(hintFor("'count' is not a function")).toMatch(/variable, not a function/);
  });

  it('explains a bad conversion', () => {
    expect(hintFor('invalid conversion from const char* to int')).toMatch(/does not fit/);
  });

  it('explains an assignment used as a condition', () => {
    expect(hintFor('suggest parentheses around assignment used as truth value')).toMatch(/Use ==/);
  });

  it('names the signature when arguments are missing', () => {
    expect(hintFor("too few arguments to function 'void pinMode(uint8_t, uint8_t)'")).toMatch(
      /pinMode/
    );
  });

  it('explains too many arguments', () => {
    expect(hintFor("too many arguments to function 'void delay(unsigned long)'")).toMatch(
      /more arguments/
    );
  });

  it('explains integer overflow', () => {
    expect(hintFor('integer overflow in expression')).toMatch(/long/);
  });

  it('explains a redefinition', () => {
    expect(hintFor("redefinition of 'int value'")).toMatch(/already defined/);
  });

  it('explains an unterminated string', () => {
    expect(hintFor('missing terminating " character')).toMatch(/quote is not closed/);
  });

  it('gives a delay-specific hint when a string is passed to delay', () => {
    expect(hintFor('invalid conversion from const char* to long', 'delay("1000");')).toMatch(
      /delay\(\) takes a number/
    );
  });

  it('gives a pinMode-specific hint for the wrong argument count', () => {
    expect(hintFor('too few arguments to function', 'pinMode(13);')).toMatch(/two arguments/);
  });

  it('returns undefined for a message it does not recognise', () => {
    expect(hintFor('some totally novel compiler complaint')).toBeUndefined();
  });
});

describe('applyHints', () => {
  it('attaches a hint without mutating the input diagnostics', () => {
    const input = [
      {
        line: 6,
        col: 16,
        severity: 'error' as const,
        message: "'ledPin' was not declared in this scope",
        file: 'sketch.ino',
      },
    ];
    const output = applyHints(input);
    expect(output[0]?.hint).toMatch(/Declare it before use/);
    expect(input[0]).not.toHaveProperty('hint');
  });
});

describe('staticWarnings', () => {
  it('warns when Serial is used without Serial.begin', () => {
    const sketch = ['void setup() {', '}', 'void loop() {', '  Serial.println("hi");', '}'].join('\n');
    const warnings = staticWarnings(sketch);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.line).toBe(4);
    expect(warnings[0]?.message).toMatch(/Serial.begin\(\) is never called/);
  });

  it('stays quiet when Serial.begin is present', () => {
    const sketch = [
      'void setup() {',
      '  Serial.begin(9600);',
      '}',
      'void loop() {',
      '  Serial.println("hi");',
      '}',
    ].join('\n');
    expect(staticWarnings(sketch)).toHaveLength(0);
  });

  it('does not fire on a sketch that never mentions Serial', () => {
    expect(staticWarnings('void setup(){}\nvoid loop(){}')).toHaveLength(0);
  });
});
