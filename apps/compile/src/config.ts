import { z } from 'zod';

const boolish = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  HOST: z.string().min(1).default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  /** Worker processes that may run arduino-cli at the same time. */
  COMPILE_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  /** Requests allowed to wait for a worker before BUSY is returned. */
  MAX_QUEUE: z.coerce.number().int().min(1).max(1000).default(100),
  /** Estimated queue wait above which we refuse instead of making the client wait. */
  MAX_QUEUE_WAIT_MS: z.coerce.number().int().min(1000).max(300_000).default(30_000),
  COMPILE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(15_000),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(40_000),

  /** Compiles per IP per minute, counted over every request that reaches the queue. */
  RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(10_000).default(30),
  /** Stricter budget for requests that cannot be answered from cache. */
  RATE_LIMIT_MISS_PER_MIN: z.coerce.number().int().min(1).max(10_000).default(12),

  /** Result cache (JSON per hash). Must be writable. */
  CACHE_DIR: z.string().min(1).default('/var/cache/workbench'),
  /** arduino-cli --build-cache-path. Keeps the core objects warm. */
  BUILD_CACHE_DIR: z.string().min(1).default('/var/cache/arduino'),
  /** Scratch space; every job gets a UUID subdirectory that is removed afterwards. */
  JOB_DIR: z.string().min(1).default('/tmp/jobs'),

  ALLOWED_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  TRUST_PROXY: boolish.default('false'),

  ARDUINO_CLI_PATH: z.string().min(1).default('arduino-cli'),
  FQBN: z.string().min(1).default('arduino:avr:uno'),
  /** Pinned at image build time; echoed back so clients can see what built their HEX. */
  ARDUINO_CLI_VERSION: z.string().min(1).default('unknown'),
  AVR_CORE_VERSION: z.string().min(1).default('unknown'),
  /** The only board this phase accepts. */
  BOARD: z.string().min(1).default('uno'),

  SKETCH_MAX_BYTES: z.coerce.number().int().min(1024).default(64 * 1024),
  BODY_LIMIT_BYTES: z.coerce.number().int().min(1024).default(80 * 1024),
  MEMORY_CACHE_ENTRIES: z.coerce.number().int().min(1).default(500),
  MEMORY_CACHE_BYTES: z.coerce.number().int().min(1024).default(50 * 1024 * 1024),
});

export type Config = z.infer<typeof envSchema>;

/** Parse and validate configuration, exiting with a readable message when invalid. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (parsed.success) return parsed.data;

  const lines = parsed.error.issues.map((issue) => {
    const key = issue.path.join('.') || '(root)';
    return `  ${key}: ${issue.message}`;
  });
  throw new Error(
    `Invalid compile service configuration:\n${lines.join('\n')}\n` +
      'Check apps/compile/.env.example for the supported variables.'
  );
}
