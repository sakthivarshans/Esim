/**
 * Sliding-window rate limiter keyed by client IP.
 *
 * Written by hand rather than pulled from a plugin because the compile route
 * needs two budgets at once: one for every request and a stricter one that only
 * counts requests that will actually start a compiler process.
 */
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  private lastSweep = Date.now();

  constructor(
    private readonly limit: number,
    private readonly windowMs = 60_000
  ) {}

  /**
   * Record a hit for `key`.
   * Returns null when allowed, or the number of seconds to wait when blocked.
   */
  check(key: string, now: number = Date.now()): number | null {
    this.sweep(now);
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((stamp) => stamp > cutoff);

    if (recent.length >= this.limit) {
      const oldest = recent[0] ?? now;
      const retryMs = Math.max(1000, oldest + this.windowMs - now);
      this.hits.set(key, recent);
      return Math.ceil(retryMs / 1000);
    }

    recent.push(now);
    this.hits.set(key, recent);
    return null;
  }

  /** Remaining budget without consuming any, used by /health and tests. */
  remaining(key: string, now: number = Date.now()): number {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((stamp) => stamp > cutoff);
    return Math.max(0, this.limit - recent.length);
  }

  private sweep(now: number): void {
    // Keep the map from growing without bound on a busy public endpoint.
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    const cutoff = now - this.windowMs;
    for (const [key, stamps] of this.hits) {
      const recent = stamps.filter((stamp) => stamp > cutoff);
      if (recent.length === 0) this.hits.delete(key);
      else this.hits.set(key, recent);
    }
  }
}
