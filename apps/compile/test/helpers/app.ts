import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../../src/config.js';
import { resolveToolchain } from '../../src/toolchain.js';
import { createServices } from '../../src/services.js';
import { buildApp } from '../../src/app.js';
import type { Config } from '../../src/config.js';
import type { Services } from '../../src/services.js';
import type { FastifyInstance } from 'fastify';

export interface TestApp {
  app: FastifyInstance;
  services: Services;
  config: Config;
  root: string;
}

/**
 * A real service instance: real arduino-cli, real queue, real cache.
 * Only the storage directories are temporary so tests cannot collide.
 */
export async function createTestApp(overrides: Record<string, string> = {}): Promise<TestApp> {
  const root = await mkdtemp(join(tmpdir(), 'wb-int-'));

  const base = loadConfig({
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    CACHE_DIR: join(root, 'results'),
    JOB_DIR: join(root, 'jobs'),
    ...overrides,
  } as NodeJS.ProcessEnv);

  const config = await resolveToolchain(base);
  const services = await createServices(config);
  const app = buildApp(config, services);
  await app.ready();

  return { app, services, config, root };
}

export async function closeTestApp(testApp: TestApp): Promise<void> {
  await testApp.app.close();
}
