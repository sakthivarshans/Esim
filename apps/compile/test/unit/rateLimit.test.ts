import { describe, expect, it } from 'vitest';
import { SlidingWindowLimiter } from '../../src/core/rateLimit.js';

const T0 = 1_700_000_000_000;

describe('SlidingWindowLimiter', () => {
  it('allows requests up to the limit', () => {
    const limiter = new SlidingWindowLimiter(3);
    expect(limiter.check('ip', T0)).toBeNull();
    expect(limiter.check('ip', T0 + 1)).toBeNull();
    expect(limiter.check('ip', T0 + 2)).toBeNull();
  });

  it('blocks the request after the limit and reports Retry-After seconds', () => {
    const limiter = new SlidingWindowLimiter(2);
    limiter.check('ip', T0);
    limiter.check('ip', T0 + 1000);

    const retry = limiter.check('ip', T0 + 2000);
    expect(retry).toBe(58);
  });

  it('keeps budgets separate per client IP', () => {
    const limiter = new SlidingWindowLimiter(1);
    expect(limiter.check('a', T0)).toBeNull();
    expect(limiter.check('b', T0)).toBeNull();
    expect(limiter.check('a', T0 + 10)).toBe(60);
  });

  it('allows requests again once the window slides past them', () => {
    const limiter = new SlidingWindowLimiter(1);
    expect(limiter.check('ip', T0)).toBeNull();
    expect(limiter.check('ip', T0 + 30_000)).toBe(30);
    expect(limiter.check('ip', T0 + 61_000)).toBeNull();
  });

  it('reports the remaining budget without consuming it', () => {
    const limiter = new SlidingWindowLimiter(5);
    limiter.check('ip', T0);
    expect(limiter.remaining('ip', T0)).toBe(4);
    expect(limiter.remaining('ip', T0)).toBe(4);
    expect(limiter.remaining('other', T0)).toBe(5);
  });

  it('sweeps idle keys so the map cannot grow without bound', () => {
    const limiter = new SlidingWindowLimiter(2, 1000);
    limiter.check('old', T0);
    // Two windows later the sweep drops the idle key and its budget resets.
    expect(limiter.remaining('old', T0 + 5000)).toBe(2);
  });
});
