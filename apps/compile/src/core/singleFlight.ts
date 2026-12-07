/**
 * Collapse duplicate concurrent work. Two students pressing Compile on the same
 * sketch at the same moment must produce one arduino-cli process, not two.
 */
export class SingleFlight<T> {
  private readonly inflight = new Map<string, Promise<T>>();
  private joined = 0;

  get size(): number {
    return this.inflight.size;
  }

  /** Number of callers that attached to someone else's job. */
  get joinedCount(): number {
    return this.joined;
  }

  run(key: string, task: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) {
      this.joined += 1;
      return existing;
    }

    const promise = task().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }

  has(key: string): boolean {
    return this.inflight.has(key);
  }
}
