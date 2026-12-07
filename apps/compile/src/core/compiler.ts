import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import type { Config } from '../config.js';
import type { CompileResult, Diagnostic, MemoryStats, ToolchainInfo } from '../types.js';
import { parseAvrSize, parseMemoryStats } from './memory.js';
import { applyHints, staticWarnings } from './hints.js';
import { parseCompilerOutput, scrubPaths } from './parse.js';
import { runProcess, type RunResult } from './runner.js';

export class CompileTimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Compilation exceeded ${timeoutMs} ms`);
    this.name = 'CompileTimeoutError';
  }
}

export class CompileInternalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CompileInternalError';
  }
}

export type Runner = typeof runProcess;

export interface CompilerOptions {
  config: Config;
  /** Injectable so unit tests can drive the pipeline without a toolchain. */
  runner?: Runner;
  toolchain?: ToolchainInfo;
}

/**
 * Owns the scratch directory lifecycle and the arduino-cli invocation.
 *
 * One job = one UUID directory that is deleted in a `finally`, including on
 * timeout, so a killed compile cannot leave rubbish behind.
 */
export class Compiler {
  private readonly runner: Runner;
  private readonly toolchain: ToolchainInfo;

  constructor(private readonly options: CompilerOptions) {
    this.runner = options.runner ?? runProcess;
    this.toolchain = options.toolchain ?? {
      core: `arduino:avr@${options.config.AVR_CORE_VERSION}`,
      cli: options.config.ARDUINO_CLI_VERSION,
    };
  }

  get toolchainInfo(): ToolchainInfo {
    return this.toolchain;
  }

  async compile(sketch: string, board: string, hash: string): Promise<CompileResult> {
    const startedAt = Date.now();
    const jobId = randomUUID();
    const jobDir = join(this.options.config.JOB_DIR, jobId);
    const sketchDir = join(jobDir, 'sketch');
    const outDir = join(jobDir, 'out');

    try {
      await mkdir(sketchDir, { recursive: true });
      await mkdir(outDir, { recursive: true });
      await writeFile(join(sketchDir, 'sketch.ino'), sketch, 'utf8');

      const run = await this.runner(
        this.options.config.ARDUINO_CLI_PATH,
        [
          'compile',
          '--fqbn',
          this.options.config.FQBN,
          '--output-dir',
          outDir,
          '--warnings',
          'all',
          '--no-color',
          sketchDir,
        ],
        {
          timeoutMs: this.options.config.COMPILE_TIMEOUT_MS,
          // The build cache keeps core objects warm between jobs. It is set by
          // environment because --build-cache-path is deprecated in cli 1.x.
          env: { ARDUINO_BUILD_CACHE_PATH: this.options.config.BUILD_CACHE_DIR },
        }
      );

      if (run.timedOut) throw new CompileTimeoutError(this.options.config.COMPILE_TIMEOUT_MS);
      if (run.spawnError) {
        throw new CompileInternalError(`Could not start the compiler: ${run.spawnError}`);
      }

      const output = `${run.stdout}\n${run.stderr}`;
      const durationMs = Date.now() - startedAt;

      if (run.code !== 0) {
        return this.failure(sketch, hash, output, durationMs);
      }

      return await this.success(sketch, hash, output, outDir, durationMs);
    } finally {
      await rm(jobDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private failure(sketch: string, hash: string, output: string, durationMs: number): CompileResult {
    const parsed = parseCompilerOutput(output, sketch);
    const errors = applyHints(parsed.errors, sketch);
    const warnings = this.sketchWarnings(parsed.warnings, sketch);

    return {
      ok: false,
      hash,
      errors: errors.length > 0 ? errors : [this.fallbackError(output)],
      warnings,
      durationMs,
    };
  }

  /**
   * `--warnings all` also reports unused parameters inside the Arduino core.
   * Students should only see diagnostics about their own sketch.
   */
  private sketchWarnings(warnings: Diagnostic[], sketch: string): Diagnostic[] {
    return [...applyHints(warnings, sketch), ...staticWarnings(sketch)].filter(
      (diag) => diag.file === 'sketch.ino'
    );
  }

  /** Guarantees the client always gets at least one readable error row. */
  private fallbackError(output: string): {
    line: number;
    col: number;
    severity: 'error';
    file: string;
    message: string;
  } {
    const lines = output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !/^Error during build/.test(line));

    // Prefer a line that actually says "error" over a stray warning.
    const firstLine = lines.find((line) => /\berror\b/i.test(line)) ?? lines[0];

    return {
      line: 1,
      col: 1,
      severity: 'error',
      file: 'sketch.ino',
      message: scrubPaths(firstLine ?? 'The compiler rejected this sketch but gave no details.'),
    };
  }

  private async success(
    sketch: string,
    hash: string,
    output: string,
    outDir: string,
    durationMs: number
  ): Promise<CompileResult> {
    const hex = await this.readHex(outDir);
    if (!hex) {
      throw new CompileInternalError('The build reported success but produced no HEX file.');
    }

    const stats = await this.readStats(output, outDir);
    if (!stats) {
      // Never invent numbers: report the failure instead of showing 0 bytes.
      throw new CompileInternalError('The build succeeded but memory usage could not be read.');
    }
    const parsed = parseCompilerOutput(output, sketch);

    return {
      ok: true,
      hash,
      cached: false,
      hex,
      stats,
      warnings: this.sketchWarnings(parsed.warnings, sketch),
      durationMs,
      toolchain: this.toolchain,
    };
  }

  private async readHex(outDir: string): Promise<string | null> {
    try {
      const entries = await readdir(outDir);
      const hexName = entries.find((name) => name.endsWith('.hex'));
      if (!hexName) return null;
      const text = await readFile(join(outDir, hexName), 'utf8');
      return text.trim().length > 0 ? text : null;
    } catch {
      return null;
    }
  }

  private async readStats(output: string, outDir: string): Promise<MemoryStats | null> {
    const fromSummary = parseMemoryStats(output);
    if (fromSummary) return fromSummary;

    // Fallback: measure the ELF directly so stats are never invented.
    const elf = await this.findElf(outDir);
    if (!elf) return null;
    const sized = await this.runner(
      'avr-size',
      ['-A', elf],
      { timeoutMs: 5000, env: { PATH: process.env.PATH ?? '' } }
    );
    if (sized.code !== 0) return null;
    return parseAvrSize(sized.stdout);
  }

  private async findElf(outDir: string): Promise<string | null> {
    try {
      const entries = await readdir(outDir);
      const elf = entries.find((name) => name.endsWith('.elf'));
      return elf ? join(outDir, elf) : null;
    } catch {
      return null;
    }
  }

}

export type { RunResult };
