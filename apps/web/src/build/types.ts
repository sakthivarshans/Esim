/**
 * Mirror of the compile service contract in `apps/compile/src/types.ts`.
 * Duplicated on purpose: the browser bundle must not import server code.
 */

export type Severity = 'error' | 'warning';

export interface Diagnostic {
  line: number;
  col: number;
  severity: Severity;
  message: string;
  file: string;
  hint?: string;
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
