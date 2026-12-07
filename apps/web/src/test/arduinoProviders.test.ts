import { describe, expect, it } from 'vitest';
import { findEntry } from '../code/arduinoApi';
import { findEnclosingCall } from '../code/arduinoProviders';

/** Caret position right after the `^` marker in the source text. */
function at(source: string): { text: string; offset: number } {
  const offset = source.indexOf('^');
  if (offset === -1) throw new Error('missing ^ marker');
  return { text: source.slice(0, offset) + source.slice(offset + 1), offset };
}

function call(source: string) {
  const { text, offset } = at(source);
  return findEnclosingCall(text, offset);
}

describe('findEnclosingCall', () => {
  it('finds the call the caret sits inside', () => {
    expect(call('digitalWrite(13^, HIGH);')).toEqual({ name: 'digitalWrite', argIndex: 0 });
  });

  it('counts the argument the caret is in', () => {
    expect(call('digitalWrite(13, ^HIGH);')).toEqual({ name: 'digitalWrite', argIndex: 1 });
  });

  it('ignores a call that already closed', () => {
    expect(call('digitalWrite(13, HIGH); delay(^')).toBeNull();
  });

  it('returns null outside any call', () => {
    expect(call('int x = 1;\n^')).toBeNull();
  });

  it('follows the innermost call when calls are nested', () => {
    expect(call('analogWrite(9, map(value, 0, 1023, 0^, 255));')).toEqual({
      name: 'map',
      argIndex: 3,
    });
  });

  it('finds a method call with its receiver', () => {
    expect(call('Serial.print(^')).toEqual({ name: 'Serial.print', argIndex: 0 });
  });

  it('handles a comma inside a nested call without counting it', () => {
    expect(call('delay(max(1, 2)^);')).toEqual({ name: 'max', argIndex: 1 });
  });

  it('reports a keyword so the provider can ignore it', () => {
    expect(call('if (^')).toEqual({ name: 'if', argIndex: 0 });
    expect(findEntry('if')).toBeUndefined();
  });
});
