import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, type Config } from '../../src/config.js';

let counter = 0;

/** Build a validated config for tests, with writable directories. */
export function testConfig(overrides: Record<string, string> = {}): Config {
  counter += 1;
  const root = mkdtempSync(join(tmpdir(), `wb-test-${counter}-`));

  return loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    ARDUINO_CLI_VERSION: '1.1.1',
    AVR_CORE_VERSION: '1.8.6',
    CACHE_DIR: join(root, 'results'),
    BUILD_CACHE_DIR: join(root, 'build'),
    JOB_DIR: join(root, 'jobs'),
    RATE_LIMIT_PER_MIN: '1000',
    RATE_LIMIT_MISS_PER_MIN: '1000',
    ...overrides,
  } as NodeJS.ProcessEnv);
}

export function tempDir(prefix = 'wb-tmp-'): string {
  return mkdtempSync(join(tmpdir(), prefix));
}
