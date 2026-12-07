import type { Config } from './config.js';
import { runProcess } from './core/runner.js';

/**
 * Fill in the toolchain versions that get echoed to clients.
 *
 * The Docker image bakes these in; elsewhere we ask the binary directly so a
 * stale image can never report a version it is not actually using.
 */
export async function resolveToolchain(config: Config): Promise<Config> {
  const resolved = { ...config };

  if (resolved.ARDUINO_CLI_VERSION === 'unknown') {
    const result = await runProcess(
      resolved.ARDUINO_CLI_PATH,
      ['version', '--format', 'json'],
      { timeoutMs: 10_000 }
    );
    if (result.code !== 0) {
      throw new Error(
        `Cannot run "${resolved.ARDUINO_CLI_PATH}". Install arduino-cli or set ARDUINO_CLI_PATH.\n` +
          (result.spawnError ?? result.stderr.trim())
      );
    }
    const parsed = JSON.parse(result.stdout) as { VersionString?: string };
    resolved.ARDUINO_CLI_VERSION = parsed.VersionString ?? 'unknown';
  }

  if (resolved.AVR_CORE_VERSION === 'unknown') {
    const result = await runProcess(
      resolved.ARDUINO_CLI_PATH,
      ['core', 'list', '--format', 'json'],
      { timeoutMs: 10_000 }
    );
    if (result.code !== 0) {
      throw new Error(`Cannot list installed Arduino cores: ${result.stderr.trim()}`);
    }
    const cores = JSON.parse(result.stdout) as Array<{ id?: string; installed?: string }>;
    const avr = cores.find((core) => core.id === 'arduino:avr');
    resolved.AVR_CORE_VERSION = avr?.installed ?? 'unknown';
  }

  if (resolved.AVR_CORE_VERSION === 'unknown') {
    throw new Error(
      'The arduino:avr core is not installed. Run "arduino-cli core install arduino:avr" in the image build.'
    );
  }

  return resolved;
}
