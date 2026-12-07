import { describe, expect, it, vi } from 'vitest';
import type { CompileResult } from '../../src/types.js';
import type { Compiler } from '../../src/core/compiler.js';
import { CompileInternalError, CompileTimeoutError } from '../../src/core/compiler.js';
import { ResultCache } from '../../src/core/cache.js';
import { CompileQueue } from '../../src/core/queue.js';
import { SingleFlight } from '../../src/core/singleFlight.js';
import { SlidingWindowLimiter } from '../../src/core/rateLimit.js';
import { runPipeline, type PipelineDeps } from '../../src/pipeline.js';
import { RequestError } from '../../src/validate.js';
import { tempDir, testConfig } from '../helpers/config.js';

const success: CompileResult = {
  ok: true,
  hash: 'h',
  cached: false,
  hex: ':00000001FF',
  stats: { flashBytes: 924, flashMax: 32256, flashPct: 2, ramBytes: 9, ramMax: 2048, ramPct: 0 },
  warnings: [],
  durationMs: 5,
  toolchain: { core: 'arduino:avr@1.8.6', cli: '1.1.1' },
};

const failure: CompileResult = {
  ok: false,
  hash: 'h',
  errors: [
    {
      line: 4,
      col: 1,
      severity: 'error',
      file: 'sketch.ino',
      message: "expected ';' before '}' token",
    },
  ],
  warnings: [],
  durationMs: 3,
};

interface Harness {
  deps: PipelineDeps;
  compile: ReturnType<typeof vi.fn>;
}

async function harness(overrides: {
  result?: CompileResult;
  queue?: CompileQueue;
  generalLimit?: number;
  missLimit?: number;
  compileImpl?: () => Promise<CompileResult>;
} = {}): Promise<Harness> {
  const config = testConfig({
    COMPILE_CONCURRENCY: '1',
    MAX_QUEUE: '100',
  });
  const cache = new ResultCache(tempDir('wb-cache-'), 100, 1024 * 1024);
  await cache.init();

  const compile = vi.fn(
    overrides.compileImpl ??
      (async () => overrides.result ?? success)
  );

  const deps: PipelineDeps = {
    config,
    compiler: { compile } as unknown as Compiler,
    cache,
    queue: overrides.queue ?? new CompileQueue(1, 100, 30_000),
    singleFlight: new SingleFlight<CompileResult>(),
    limiter: new SlidingWindowLimiter(overrides.generalLimit ?? 1000),
    missLimiter: new SlidingWindowLimiter(overrides.missLimit ?? 1000),
  };

  return { deps, compile };
}

function expectRequestError(error: unknown, status: number, code: string): RequestError {
  expect(error).toBeInstanceOf(RequestError);
  const requestError = error as RequestError;
  expect(requestError.status).toBe(status);
  expect(requestError.code).toBe(code);
  return requestError;
}

describe('runPipeline — caching', () => {
  it('compiles once and serves the second request from the cache', async () => {
    const { deps, compile } = await harness();
    const input = { sketch: 'void setup(){}\nvoid loop(){}', board: 'uno', clientIp: '1.1.1.1' };

    const first = await runPipeline(deps, input);
    expect(first.cached).toBe(false);
    expect(first.result).toEqual(success);
    expect(compile).toHaveBeenCalledTimes(1);

    const second = await runPipeline(deps, input);
    expect(second.cached).toBe(true);
    expect(second.result.ok).toBe(true);
    expect(compile).toHaveBeenCalledTimes(1);
  });

  it('caches a failed build so the same mistake is not recompiled', async () => {
    const { deps, compile } = await harness({ result: failure });
    const input = { sketch: 'bad', board: 'uno', clientIp: '1.1.1.1' };

    const first = await runPipeline(deps, input);
    expect(first.result.ok).toBe(false);
    const second = await runPipeline(deps, input);
    expect(second.cached).toBe(true);
    expect(second.result).toEqual(failure);
    expect(compile).toHaveBeenCalledTimes(1);
  });

  it('never caches a timeout', async () => {
    let calls = 0;
    const { deps } = await harness({
      compileImpl: async () => {
        calls += 1;
        throw new CompileTimeoutError(15_000);
      },
    });
    const input = { sketch: 'slow', board: 'uno', clientIp: '1.1.1.1' };

    await expect(runPipeline(deps, input)).rejects.toBeInstanceOf(RequestError);
    await expect(runPipeline(deps, input)).rejects.toBeInstanceOf(RequestError);
    expect(calls).toBe(2);
  });
});

describe('runPipeline — single flight', () => {
  it('runs one compiler for two identical requests at the same moment', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;

    const { deps } = await harness({
      compileImpl: async () => {
        calls += 1;
        await gate;
        return success;
      },
    });
    const input = { sketch: 'same', board: 'uno', clientIp: '1.1.1.1' };

    const first = runPipeline(deps, input);
    const second = runPipeline(deps, input);
    await Promise.resolve();
    release();

    const [a, b] = await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(a.result).toEqual(success);
    expect(b.result).toEqual(success);
    expect(b.queueWaitMs).toBe(0);
  });
});

describe('runPipeline — rate limits', () => {
  it('returns 429 with Retry-After once the per-IP budget is spent', async () => {
    const { deps } = await harness({ generalLimit: 1 });
    const input = { sketch: 'x', board: 'uno', clientIp: '9.9.9.9' };

    await runPipeline(deps, input);
    try {
      await runPipeline(deps, { ...input, sketch: 'y' });
      throw new Error('expected a rate limit');
    } catch (error) {
      const requestError = expectRequestError(error, 429, 'RATE_LIMITED');
      expect(requestError.retryAfterSec).toBeGreaterThan(0);
      expect(requestError.message).toMatch(/Try again in \d+s/);
    }
  });

  it('applies the stricter miss budget only to cache misses', async () => {
    const { deps, compile } = await harness({ missLimit: 1 });
    const first = { sketch: 'one', board: 'uno', clientIp: '9.9.9.9' };

    await runPipeline(deps, first);
    // A cache hit is still allowed even though the miss budget is spent.
    await expect(runPipeline(deps, first)).resolves.toBeDefined();

    await expect(runPipeline(deps, { ...first, sketch: 'two' })).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
    });
    expect(compile).toHaveBeenCalledTimes(1);
  });
});

describe('runPipeline — capacity', () => {
  it('returns 503 BUSY with Retry-After when the queue is full', async () => {
    const queue = new CompileQueue(1, 1, 30_000);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    // Occupy the only worker and fill the single waiting slot.
    const running = queue.submit(async () => {
      await gate;
    });
    const waiting = queue.submit(async () => undefined);

    const { deps, compile } = await harness({ queue });

    try {
      await runPipeline(deps, { sketch: 'c', board: 'uno', clientIp: '1.1.1.1' });
      throw new Error('expected BUSY');
    } catch (error) {
      const requestError = expectRequestError(error, 503, 'BUSY');
      expect(requestError.retryAfterSec).toBe(5);
    }
    expect(compile).not.toHaveBeenCalled();

    release();
    await Promise.all([running, waiting]);
  });
});

describe('runPipeline — error translation', () => {
  it('maps a compile timeout to 504 COMPILE_TIMEOUT', async () => {
    const { deps } = await harness({
      compileImpl: async () => {
        throw new CompileTimeoutError(15_000);
      },
    });

    try {
      await runPipeline(deps, { sketch: 'slow', board: 'uno', clientIp: '1.1.1.1' });
      throw new Error('expected a timeout');
    } catch (error) {
      const requestError = expectRequestError(error, 504, 'COMPILE_TIMEOUT');
      expect(requestError.message).toMatch(/longer than 15s/);
    }
  });

  it('maps an internal compiler failure to 500 INTERNAL', async () => {
    const { deps } = await harness({
      compileImpl: async () => {
        throw new CompileInternalError('The build reported success but produced no HEX file.');
      },
    });

    try {
      await runPipeline(deps, { sketch: 'odd', board: 'uno', clientIp: '1.1.1.1' });
      throw new Error('expected an internal error');
    } catch (error) {
      const requestError = expectRequestError(error, 500, 'INTERNAL');
      expect(requestError.message).toMatch(/no HEX file/);
    }
  });

  it('reports the hash of the submitted sketch', async () => {
    const { deps } = await harness();
    const output = await runPipeline(deps, {
      sketch: 'void setup(){}\nvoid loop(){}',
      board: 'uno',
      clientIp: '1.1.1.1',
    });
    expect(output.hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
