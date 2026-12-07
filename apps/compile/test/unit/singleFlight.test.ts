import { describe, expect, it } from 'vitest';
import { SingleFlight } from '../../src/core/singleFlight.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('SingleFlight', () => {
  it('runs the task once for concurrent callers with the same key', async () => {
    const flight = new SingleFlight<string>();
    const gate = deferred<string>();
    let calls = 0;

    const task = () => {
      calls += 1;
      return gate.promise;
    };

    const a = flight.run('k', task);
    const b = flight.run('k', task);
    const c = flight.run('k', task);

    gate.resolve('result');
    expect(await Promise.all([a, b, c])).toEqual(['result', 'result', 'result']);
    expect(calls).toBe(1);
    expect(flight.joinedCount).toBe(2);
  });

  it('runs separate tasks for different keys', async () => {
    const flight = new SingleFlight<number>();
    let calls = 0;
    const task = async () => {
      calls += 1;
      return calls;
    };

    await Promise.all([flight.run('a', task), flight.run('b', task)]);
    expect(calls).toBe(2);
  });

  it('forgets the key after the task settles, so the next call runs again', async () => {
    const flight = new SingleFlight<string>();
    let calls = 0;
    const task = async () => {
      calls += 1;
      return 'ok';
    };

    await flight.run('k', task);
    expect(flight.has('k')).toBe(false);
    await flight.run('k', task);
    expect(calls).toBe(2);
  });

  it('clears the key even when the task rejects', async () => {
    const flight = new SingleFlight<string>();
    await expect(
      flight.run('k', async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    expect(flight.has('k')).toBe(false);
  });
});
