/** Shared request/response contracts for the compile service. */

export type Severity = 'error' | 'warning';

export interface Diagnostic {
  /** 1-based line in the file named by `file`. */
  line: number;
  /** 1-based column, or 1 when the compiler did not report one. */
  col: number;
  severity: Severity;
  message: string;
  /** File the diagnostic belongs to. `sketch.ino` for the student's code. */
  file: string;
  /** Friendly, secondary explanation for common student mistakes. */
  hint?: string;
  /** Compiler notes and source excerpts that follow the diagnostic. */
  detail?: string;
}

export interface MemoryStats {
  flashBytes: number;
  flashMax: number;
  flashPct: number;
  ramBytes: number;
  ramMax: number;
  ramPct: number;
}

export interface ToolchainInfo {
  core: string;
  cli: string;
}

export interface CompileSuccess {
  ok: true;
  hash: string;
  cached: boolean;
  hex: string;
  stats: MemoryStats;
  warnings: Diagnostic[];
  durationMs: number;
  toolchain: ToolchainInfo;
}

export interface CompileFailure {
  ok: false;
  hash: string;
  errors: Diagnostic[];
  warnings: Diagnostic[];
  durationMs: number;
}

export type CompileResult = CompileSuccess | CompileFailure;

export interface CompileRequest {
  sketch: string;
  board: string;
}

/** Error codes shared by the HTTP layer and the tests. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'SKETCH_TOO_LARGE'
  | 'FORBIDDEN_INCLUDE'
  | 'RATE_LIMITED'
  | 'BUSY'
  | 'COMPILE_TIMEOUT'
  | 'INTERNAL';
