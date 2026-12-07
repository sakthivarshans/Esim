import type { Config } from './config.js';
import { Compiler } from './core/compiler.js';
import { ResultCache } from './core/cache.js';
import { CompileQueue } from './core/queue.js';
import { SlidingWindowLimiter } from './core/rateLimit.js';
import { SingleFlight } from './core/singleFlight.js';
import type { CompileResult } from './types.js';

export interface Services {
  compiler: Compiler;
  cache: ResultCache;
  queue: CompileQueue;
  singleFlight: SingleFlight<CompileResult>;
  limiter: SlidingWindowLimiter;
  missLimiter: SlidingWindowLimiter;
}

/** Wire the dependency graph once, so tests can swap individual pieces. */
export async function createServices(config: Config): Promise<Services> {
  const cache = new ResultCache(
    config.CACHE_DIR,
    config.MEMORY_CACHE_ENTRIES,
    config.MEMORY_CACHE_BYTES
  );
  await cache.init();

  return {
    compiler: new Compiler({ config }),
    cache,
    queue: new CompileQueue(config.COMPILE_CONCURRENCY, config.MAX_QUEUE, config.MAX_QUEUE_WAIT_MS),
    singleFlight: new SingleFlight<CompileResult>(),
    limiter: new SlidingWindowLimiter(config.RATE_LIMIT_PER_MIN),
    missLimiter: new SlidingWindowLimiter(config.RATE_LIMIT_MISS_PER_MIN),
  };
}
