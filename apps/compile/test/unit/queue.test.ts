import { describe, expect, it } from 'vitest';
import { CompileQueue, QueueFullError, QueueWaitTooLongError } from '../../src/core/queue.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('CompileQueue', () => {
  it('runs work immediately while a slot is free', async () => {
    const queue = new CompileQueue(2, 10, 30_000);
    const value = await queue.submit(async () => 'done');
    expect(value).toBe('done');
    expect(queue.running).toBe(0);
  });

  it('never runs more than the concurrency limit at once', async () => {
    const queue = new CompileQueue(2, 10, 30_000);
    let peak = 0;
    let active = 0;

    const job = async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return true;
    };

    await Promise.all([queue.submit(job), queue.submit(job), queue.submit(job), queue.submit(job)]);
    expect(peak).toBeLessThanOrEqual(2);
  });

  it('runs waiting jobs in FIFO order', async () => {
    const queue = new CompileQueue(1, 10, 30_000);
    const order: number[] = [];
    const gate = deferred<void>();

    const first = queue.submit(async () => {
      await gate.promise;
      order.push(1);
    });
    const second = queue.submit(async () => {
      order.push(2);
    });
    const third = queue.submit(async () => {
      order.push(3);
    });

    gate.resolve();
    await Promise.all([first, second, third]);
    expect(order).toEqual([1, 2, 3]);
  });

  it('rejects with QueueFullError when the waiting list is full', async () => {
    const queue = new CompileQueue(1, 1, 30_000);
    const gate = deferred<void>();

    const running = queue.submit(async () => {
      await gate.promise;
    });
    const waiting = queue.submit(async () => undefined);

    await expect(queue.submit(async () => undefined)).rejects.toBeInstanceOf(QueueFullError);

    gate.resolve();
    await Promise.all([running, waiting]);
  });

  it('rejects with QueueWaitTooLongError when the estimate exceeds the budget', async () => {
    const queue = new CompileQueue(1, 10, 700, 500);
    const gate = deferred<void>();

    const running = queue.submit(async () => {
      await gate.promise;
    });
    const waiting = queue.submit(async () => undefined);

    // Two waiting jobs project two 500 ms rounds, above the 700 ms budget.
    await expect(queue.submit(async () => undefined)).rejects.toBeInstanceOf(QueueWaitTooLongError);

    gate.resolve();
    await Promise.all([running, waiting]);
  });

  it('reports depth and running counts for /health', async () => {
    const queue = new CompileQueue(1, 10, 30_000);
    const gate = deferred<void>();
    const running = queue.submit(async () => {
      await gate.promise;
    });
    const waiting = queue.submit(async () => undefined);

    expect(queue.running).toBe(1);
    expect(queue.depth).toBe(1);

    gate.resolve();
    await Promise.all([running, waiting]);
    expect(queue.depth).toBe(0);
  });

  it('measures an average duration once jobs finish', async () => {
    const queue = new CompileQueue(1, 10, 30_000);
    await queue.submit(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(queue.averageDurationMs()).toBeGreaterThan(0);
  });

  it('cancelAll rejects everything still waiting', async () => {
    const queue = new CompileQueue(1, 10, 30_000);
    const gate = deferred<void>();
    const running = queue.submit(async () => {
      await gate.promise;
    });
    const waiting = queue.submit(async () => undefined);

    queue.cancelAll('server shutting down');
    await expect(waiting).rejects.toThrow('server shutting down');

    gate.resolve();
    await running;
  });
});
