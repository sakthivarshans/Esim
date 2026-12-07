import { describe, expect, it } from 'vitest';
import { fingerprint } from '../build/fingerprint';

describe('fingerprint', () => {
  it('is stable for identical text', () => {
    expect(fingerprint('void setup() {}')).toBe(fingerprint('void setup() {}'));
  });

  it('changes when a character changes', () => {
    expect(fingerprint('delay(500);')).not.toBe(fingerprint('delay(501);'));
  });

  it('treats CRLF and LF as the same text', () => {
    expect(fingerprint('a\r\nb')).toBe(fingerprint('a\nb'));
  });

  it('treats a lone CR as a newline too', () => {
    expect(fingerprint('a\rb')).toBe(fingerprint('a\nb'));
  });

  it('notices whitespace-only edits so the status becomes stale', () => {
    expect(fingerprint('int a;')).not.toBe(fingerprint('int  a;'));
  });

  it('returns a short, non-empty string', () => {
    const value = fingerprint('x');
    expect(value.length).toBeGreaterThan(0);
    expect(value.length).toBeLessThan(24);
  });
});
