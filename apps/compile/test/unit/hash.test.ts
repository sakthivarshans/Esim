import { describe, expect, it } from 'vitest';
import { compileHash, normalizeSketch, sha256Hex } from '../../src/core/hash.js';

describe('normalizeSketch', () => {
  it('converts CRLF and lone CR to LF', () => {
    expect(normalizeSketch('a\r\nb\rc')).toBe('a\nb\nc');
  });

  it('strips NUL bytes that would truncate C strings', () => {
    expect(normalizeSketch('void setup()\0{}\0')).toBe('void setup(){}');
  });

  it('leaves whitespace changes intact so stale detection is honest', () => {
    expect(normalizeSketch('a b')).not.toBe(normalizeSketch('a  b'));
  });

  it('is idempotent', () => {
    const once = normalizeSketch('a\r\nb\0');
    expect(normalizeSketch(once)).toBe(once);
  });
});

describe('compileHash', () => {
  it('produces a 64 character hex digest', () => {
    expect(compileHash('void setup(){}', 'uno', '1.8.6')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable for identical input', () => {
    expect(compileHash('a', 'uno', '1.8.6')).toBe(compileHash('a', 'uno', '1.8.6'));
  });

  it('changes when the sketch changes', () => {
    expect(compileHash('a', 'uno', '1.8.6')).not.toBe(compileHash('b', 'uno', '1.8.6'));
  });

  it('changes when the core version changes, so upgrades invalidate the cache', () => {
    expect(compileHash('a', 'uno', '1.8.6')).not.toBe(compileHash('a', 'uno', '1.8.5'));
  });

  it('changes when the board changes', () => {
    expect(compileHash('a', 'uno', '1.8.6')).not.toBe(compileHash('a', 'mega', '1.8.6'));
  });

  it('matches sha256 of the documented key format', () => {
    expect(compileHash('code', 'uno', '1.0.0')).toBe(sha256Hex('code|uno|1.0.0'));
  });
});
