/** Bounded FIFO work queue with a concurrency limit and a wait estimate. */

export class QueueFullError extends Error {
  constructor(readonly depth: number) {
    super(`Queue is full (${depth} requests waiting)`);
    this.name = 'QueueFullError';
  }
}

export class QueueWaitTooLongError extends Error {
  constructor(readonly retryAfterSec: number) {
    super(`Estimated wait is ${retryAfterSec}s`);
    this.name = 'QueueWaitTooLongError';
  }
}

interface Waiter {
  start: () => void;
  reject: (error: Error) => void;
  enqueuedAt: number;
}

export class CompileQueue {
  private readonly waiting: Waiter[] = [];
  private active = 0;
  private readonly durations: number[] = [];

  constructor(
    private readonly concurrency: number,
    private readonly maxQueue: number,
    private readonly maxWaitMs: number,
    /** Seed for the estimate before any job has been measured. */
    private readonly initialEstimateMs = 1200
  ) {}

  get depth(): number {
    return this.waiting.length;
  }

  get running(): number {
    return this.active;
  }

  /** Mean duration of the last 20 finished jobs. */
  averageDurationMs(): number {
    if (this.durations.length === 0) return this.initialEstimateMs;
    const sum = this.durations.reduce((a, b) => a + b, 0);
    return sum / this.durations.length;
  }

  estimateWaitMs(): number {
    if (this.active < this.concurrency) return 0;
    const rounds = Math.ceil((this.waiting.length + 1) / this.concurrency);
    return Math.round(rounds * this.averageDurationMs());
  }

  /**
   * Run `task` now, or wait for a slot. Throws synchronously-ish when the queue
   * is full or the projected wait is longer than we are willing to hold a
   * connection open for.
   */
  submit<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.concurrency && this.waiting.length === 0) {
      return this.execute(task);
    }

    if (this.waiting.length >= this.maxQueue) {
      return Promise.reject(new QueueFullError(this.waiting.length));
    }

    const estimate = this.estimateWaitMs();
    if (estimate > this.maxWaitMs) {
      return Promise.reject(new QueueWaitTooLongError(Math.ceil(estimate / 1000)));
    }

    return new Promise<T>((resolve, reject) => {
      const waiter: Waiter = {
        enqueuedAt: Date.now(),
        reject,
        start: () => {
          this.execute(task).then(resolve, reject);
        },
      };
      this.waiting.push(waiter);
    });
  }

  private execute<T>(task: () => Promise<T>): Promise<T> {
    this.active += 1;
    const startedAt = Date.now();
    return task().finally(() => {
      this.active -= 1;
      this.durations.push(Date.now() - startedAt);
      if (this.durations.length > 20) this.durations.shift();
      this.drain();
    });
  }

  private drain(): void {
    while (this.active < this.concurrency && this.waiting.length > 0) {
      const next = this.waiting.shift();
      if (!next) return;
      next.start();
    }
  }

  /** Reject everything still waiting, used on shutdown. */
  cancelAll(reason: string): void {
    for (const waiter of this.waiting.splice(0)) {
      waiter.reject(new Error(reason));
    }
  }
}
