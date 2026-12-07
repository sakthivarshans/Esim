import type { Config } from './config.js';
import type { CompileResult } from './types.js';
import type { ResultCache } from './core/cache.js';
import type { Compiler } from './core/compiler.js';
import { CompileInternalError, CompileTimeoutError } from './core/compiler.js';
import { compileHash } from './core/hash.js';
import { QueueFullError, QueueWaitTooLongError, type CompileQueue } from './core/queue.js';
import type { SlidingWindowLimiter } from './core/rateLimit.js';
import type { SingleFlight } from './core/singleFlight.js';
import { RequestError } from './validate.js';

export interface PipelineDeps {
  config: Config;
  compiler: Compiler;
  cache: ResultCache;
  queue: CompileQueue;
  singleFlight: SingleFlight<CompileResult>;
  /** Counts every compile request. */
  limiter: SlidingWindowLimiter;
  /** Counts only requests that will start a compiler process. */
  missLimiter: SlidingWindowLimiter;
}

export interface PipelineInput {
  sketch: string;
  board: string;
  clientIp: string;
}

export interface PipelineOutput {
  result: CompileResult;
  hash: string;
  cached: boolean;
  queueWaitMs: number;
  totalMs: number;
}

/**
 * Cache → single-flight → queue → compile.
 *
 * Cache hits never touch a worker, identical in-flight hashes share one job, and
 * a saturated queue fails fast with a Retry-After instead of holding sockets.
 */
export async function runPipeline(
  deps: PipelineDeps,
  input: PipelineInput
): Promise<PipelineOutput> {
  const startedAt = Date.now();
  const hash = compileHash(input.sketch, input.board, deps.config.AVR_CORE_VERSION);

  const generalRetry = deps.limiter.check(input.clientIp);
  if (generalRetry !== null) {
    throw new RequestError(
      429,
      'RATE_LIMITED',
      `Too many compile requests from this address. Try again in ${generalRetry}s.`,
      generalRetry
    );
  }

  const hit = await deps.cache.get(hash);
  if (hit) {
    return {
      result: hit.ok ? { ...hit, cached: true, durationMs: Date.now() - startedAt } : hit,
      hash,
      cached: true,
      queueWaitMs: 0,
      totalMs: Date.now() - startedAt,
    };
  }

  const missRetry = deps.missLimiter.check(input.clientIp);
  if (missRetry !== null) {
    throw new RequestError(
      429,
      'RATE_LIMITED',
      `Too many new sketches from this address. Try again in ${missRetry}s, or compile code you have already built.`,
      missRetry
    );
  }

  const queuedAt = Date.now();
  const joined = deps.singleFlight.has(hash);

  let result: CompileResult;
  try {
    result = await deps.singleFlight.run(hash, async () => {
      // Another job may have finished between the cache check and this point.
      const late = await deps.cache.get(hash);
      if (late) return late.ok ? { ...late, cached: true } : late;

      return deps.queue.submit(async () => {
        const compiled = await deps.compiler.compile(input.sketch, input.board, hash);
        await deps.cache.set(hash, compiled);
        return compiled;
      });
    });
  } catch (error) {
    throw translate(error);
  }

  return {
    result,
    hash,
    cached: false,
    queueWaitMs: joined ? 0 : Date.now() - queuedAt,
    totalMs: Date.now() - startedAt,
  };
}

function translate(error: unknown): RequestError {
  if (error instanceof RequestError) return error;
  if (error instanceof QueueFullError) {
    return new RequestError(
      503,
      'BUSY',
      'The compile server is at capacity right now. Try again in a few seconds.',
      5
    );
  }
  if (error instanceof QueueWaitTooLongError) {
    return new RequestError(
      503,
      'BUSY',
      `The compile server is busy (about ${error.retryAfterSec}s of queued work). Try again shortly.`,
      error.retryAfterSec
    );
  }
  if (error instanceof CompileTimeoutError) {
    return new RequestError(
      504,
      'COMPILE_TIMEOUT',
      `Compilation took longer than ${Math.round(error.timeoutMs / 1000)}s and was stopped. Simplify loops or large arrays and try again.`
    );
  }
  if (error instanceof CompileInternalError) {
    return new RequestError(500, 'INTERNAL', error.message);
  }
  const message = error instanceof Error ? error.message : 'Unknown error';
  return new RequestError(500, 'INTERNAL', `The compile service failed: ${message}`);
}
