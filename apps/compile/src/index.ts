import { mkdir } from 'node:fs/promises';
import { loadConfig } from './config.js';
import { buildApp } from './app.js';
import { createServices } from './services.js';
import { resolveToolchain } from './toolchain.js';

async function main(): Promise<void> {
  const base = loadConfig();
  const config = await resolveToolchain(base);

  await mkdir(config.JOB_DIR, { recursive: true });
  await mkdir(config.BUILD_CACHE_DIR, { recursive: true });

  const services = await createServices(config);
  const app = buildApp(config, services);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');
    services.queue.cancelAll('Server is shutting down.');
    await app.close().catch(() => undefined);
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: config.PORT, host: config.HOST });
  app.log.info(
    {
      port: config.PORT,
      concurrency: config.COMPILE_CONCURRENCY,
      core: config.AVR_CORE_VERSION,
      cli: config.ARDUINO_CLI_VERSION,
    },
    'compile service ready'
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Compile service failed to start:\n${message}\n`);
  process.exit(1);
});
