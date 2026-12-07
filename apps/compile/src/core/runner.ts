import { spawn } from 'node:child_process';

export interface RunOptions {
  timeoutMs: number;
  cwd?: string;
  /** Extra environment on top of a deliberately small allowlist. */
  env?: Record<string, string>;
  /** Cap on captured output, so a runaway compiler cannot exhaust memory. */
  maxOutputBytes?: number;
}

export interface RunResult {
  code: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  spawnError?: string;
}

/** Only what arduino-cli needs. Nothing from the caller's environment leaks in. */
function baseEnv(extra?: Record<string, string>): NodeJS.ProcessEnv {
  const allow = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'USER'];
  const env: NodeJS.ProcessEnv = {};
  for (const key of allow) {
    const value = process.env[key];
    if (value !== undefined) env[key] = value;
  }
  // The image points arduino-cli at its baked-in data, staging and user
  // directories with these variables. Dropping them sends the CLI to an empty
  // ~/.arduino15, where it tries to download an index at runtime.
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith('ARDUINO_') && value !== undefined) env[key] = value;
  }
  return { ...env, ...extra };
}

function killTree(pid: number): void {
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' }).on('error', () => {
      /* the process may already be gone */
    });
    return;
  }
  // Negative pid targets the whole process group created by `detached: true`.
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* already exited */
    }
  }
}

/**
 * Run a child process with no shell, a hard timeout and whole-group termination.
 * Never accepts a command string: the argument array is the only way in.
 */
export function runProcess(
  command: string,
  args: readonly string[],
  options: RunOptions
): Promise<RunResult> {
  const startedAt = Date.now();
  const maxOutput = options.maxOutputBytes ?? 256 * 1024;

  return new Promise<RunResult>((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    let spawnError: string | undefined;

    const child = spawn(command, [...args], {
      cwd: options.cwd,
      env: baseEnv(options.env),
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      windowsHide: true,
    });

    const append = (current: string, chunk: Buffer): string => {
      if (current.length >= maxOutput) return current;
      return (current + chunk.toString('utf8')).slice(0, maxOutput);
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout = append(stdout, chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = append(stderr, chunk);
    });

    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid !== undefined) killTree(child.pid);
    }, options.timeoutMs);

    const finish = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code,
        signal,
        stdout,
        stderr,
        timedOut,
        durationMs: Date.now() - startedAt,
        spawnError,
      });
    };

    child.on('error', (error: Error) => {
      spawnError = error.message;
      finish(null, null);
    });

    child.on('close', (code, signal) => {
      finish(code, signal);
    });
  });
}
