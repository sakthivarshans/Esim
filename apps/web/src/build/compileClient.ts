import type { CompileResult } from './types';

export type CompileErrorCode =
  | 'aborted'
  | 'network'
  | 'timeout'
  | 'rate-limited'
  | 'busy'
  | 'server'
  | 'malformed'
  | 'too-large';

export class CompileClientError extends Error {
  constructor(
    message: string,
    readonly code: CompileErrorCode,
    readonly retryAfterSec?: number
  ) {
    super(message);
    this.name = 'CompileClientError';
  }
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface CompileOptions {
  signal: AbortSignal;
  /** Called before the single automatic retry, with the delay in seconds. */
  onRetry?: (waitSec: number) => void;
  fetchImpl?: FetchLike;
  maxSketchBytes?: number;
  /** Injectable for tests; defaults to a real timer. */
  delay?: (ms: number, signal: AbortSignal) => Promise<void>;
}

const DEFAULT_MAX_BYTES = 64 * 1024;

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function abortError(): CompileClientError {
  return new CompileClientError('Compile cancelled.', 'aborted');
}

function defaultDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function readErrorMessage(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null) return undefined;
  const error = (payload as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return undefined;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && message.trim().length > 0 ? message : undefined;
}

function isDiagnosticList(value: unknown): boolean {
  return Array.isArray(value);
}

export function isCompileResult(value: unknown): value is CompileResult {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;

  if (candidate.ok === true) {
    return (
      typeof candidate.hex === 'string' &&
      typeof candidate.hash === 'string' &&
      typeof candidate.stats === 'object' &&
      candidate.stats !== null &&
      isDiagnosticList(candidate.warnings)
    );
  }
  if (candidate.ok === false) {
    return isDiagnosticList(candidate.errors) && isDiagnosticList(candidate.warnings);
  }
  return false;
}

function retryAfterSeconds(response: Response): number | undefined {
  const header = response.headers.get('Retry-After');
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

/**
 * POST the sketch to the compile service.
 *
 * Busy and rate-limited responses are retried exactly once after the server's
 * Retry-After delay. Everything else surfaces as a specific, human message.
 */
export async function compile(sketch: string, options: CompileOptions): Promise<CompileResult> {
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const wait = options.delay ?? defaultDelay;
  const maxBytes = options.maxSketchBytes ?? DEFAULT_MAX_BYTES;

  if (new TextEncoder().encode(sketch).length > maxBytes) {
    throw new CompileClientError(
      `This sketch is larger than ${Math.round(maxBytes / 1024)} KB. Remove some code before compiling.`,
      'too-large'
    );
  }

  const attempt = async (): Promise<CompileResult> => {
    let response: Response;
    try {
      response = await fetchImpl('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sketch, board: 'uno' }),
        signal: options.signal,
      });
    } catch (error) {
      if (isAbortError(error) || options.signal.aborted) throw abortError();
      throw new CompileClientError(
        'Cannot reach the compile server. Check your connection.',
        'network'
      );
    }

    const retryAfter = retryAfterSeconds(response);

    if (response.status === 429) {
      throw new CompileClientError('Server is busy, retrying…', 'rate-limited', retryAfter ?? 5);
    }
    if (response.status === 503) {
      throw new CompileClientError('Server is busy, retrying…', 'busy', retryAfter ?? 5);
    }
    if (response.status === 504) {
      throw new CompileClientError(
        'The compiler took too long and was stopped. Simplify large loops or arrays and try again.',
        'timeout'
      );
    }
    if (response.status === 413) {
      throw new CompileClientError(
        `This sketch is larger than ${Math.round(maxBytes / 1024)} KB. Remove some code before compiling.`,
        'too-large'
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (isAbortError(error) || options.signal.aborted) throw abortError();
      throw new CompileClientError(
        'The compile server sent a response the app could not read. Try again.',
        'malformed'
      );
    }

    if (!response.ok) {
      throw new CompileClientError(
        readErrorMessage(payload) ?? `The compile server returned status ${response.status}.`,
        'server'
      );
    }

    if (!isCompileResult(payload)) {
      throw new CompileClientError(
        'The compile server sent a response the app could not read. Try again.',
        'malformed'
      );
    }

    return payload;
  };

  try {
    return await attempt();
  } catch (error) {
    if (error instanceof CompileClientError && (error.code === 'busy' || error.code === 'rate-limited')) {
      const waitSec = error.retryAfterSec ?? 5;
      options.onRetry?.(waitSec);
      await wait(waitSec * 1000, options.signal);
      return attempt();
    }
    throw error;
  }
}
