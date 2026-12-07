import type { Config } from './config.js';
import type { ErrorCode } from './types.js';
import { normalizeSketch } from './core/hash.js';

export class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly retryAfterSec?: number
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

export interface ValidatedInput {
  /** Canonical text that is hashed and compiled. */
  sketch: string;
  board: string;
}

function describeType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

/**
 * Validate the request body. Every branch returns a message a student can act
 * on, and none of them echo the submitted text back.
 */
export function validateCompileBody(body: unknown, config: Config): ValidatedInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new RequestError(
      400,
      'BAD_REQUEST',
      `Request body must be a JSON object with "sketch" and "board". Received ${describeType(body)}.`
    );
  }

  const candidate = body as Record<string, unknown>;

  if (!('sketch' in candidate)) {
    throw new RequestError(400, 'BAD_REQUEST', 'Request body is missing the "sketch" field.');
  }
  if (typeof candidate.sketch !== 'string') {
    throw new RequestError(
      400,
      'BAD_REQUEST',
      `"sketch" must be a string. Received ${describeType(candidate.sketch)}.`
    );
  }

  const board = candidate.board === undefined ? config.BOARD : candidate.board;
  if (typeof board !== 'string') {
    throw new RequestError(400, 'BAD_REQUEST', `"board" must be a string. Received ${describeType(board)}.`);
  }
  if (board !== config.BOARD) {
    throw new RequestError(
      400,
      'BAD_REQUEST',
      `Board "${board}" is not supported yet. This build only compiles "${config.BOARD}".`
    );
  }

  const bytes = Buffer.byteLength(candidate.sketch, 'utf8');
  if (bytes > config.SKETCH_MAX_BYTES) {
    const limitKb = Math.round(config.SKETCH_MAX_BYTES / 1024);
    throw new RequestError(
      413,
      'SKETCH_TOO_LARGE',
      `Sketch is ${(bytes / 1024).toFixed(1)} KB, over the ${limitKb} KB limit. Split it into functions or remove unused code.`
    );
  }

  const sketch = normalizeSketch(candidate.sketch);
  if (sketch.trim().length === 0) {
    throw new RequestError(
      400,
      'BAD_REQUEST',
      'The sketch is empty. A program needs at least setup() and loop().'
    );
  }

  return { sketch, board };
}
