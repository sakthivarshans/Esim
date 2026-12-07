import { create } from 'zustand';
import { compile as requestCompile, CompileClientError } from '../build/compileClient';
import { fingerprint } from '../build/fingerprint';
import type { Diagnostic, MemoryStats, ToolchainInfo } from '../build/types';
import { useCodeStore } from './codeStore';

export type BuildStatus = 'idle' | 'compiling' | 'success' | 'failed' | 'error' | 'stale';

export interface BuildState {
  status: BuildStatus;
  hash: string | null;
  /** Present only while the latest build succeeded. Cleared on every new build. */
  hex: string | null;
  stats: MemoryStats | null;
  errors: Diagnostic[];
  warnings: Diagnostic[];
  lastCompiledAt: number | null;
  compiledCodeHash: string | null;
  message: string | null;
  cached: boolean;
  durationMs: number | null;
  toolchain: ToolchainInfo | null;
  drawerOpen: boolean;

  compile: () => Promise<void>;
  /** Recompute stale/success after an edit. */
  syncStale: (code: string) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleDrawer: () => void;
  reset: () => void;
}

let controller: AbortController | null = null;
let requestCounter = 0;

const initialState = {
  status: 'idle' as BuildStatus,
  hash: null,
  hex: null,
  stats: null,
  errors: [] as Diagnostic[],
  warnings: [] as Diagnostic[],
  lastCompiledAt: null,
  compiledCodeHash: null,
  message: null,
  cached: false,
  durationMs: null,
  toolchain: null,
  drawerOpen: false,
};

export const useBuildStore = create<BuildState>((set, get) => ({
  ...initialState,

  compile: async () => {
    const id = (requestCounter += 1);
    controller?.abort();
    const next = new AbortController();
    controller = next;

    const sketch = useCodeStore.getState().code;

    // A new build always invalidates the previous HEX.
    set({
      status: 'compiling',
      hex: null,
      stats: null,
      errors: [],
      warnings: [],
      message: null,
      cached: false,
      durationMs: null,
    });

    try {
      const result = await requestCompile(sketch, {
        signal: next.signal,
        onRetry: (seconds) => {
          if (id === requestCounter) {
            set({ message: `Server is busy, retrying in ${seconds}s…` });
          }
        },
      });

      // A late response from a superseded request must never touch the UI.
      if (id !== requestCounter) return;

      const compiledCodeHash = fingerprint(sketch);
      if (result.ok) {
        set({
          status: 'success',
          hash: result.hash,
          hex: result.hex,
          stats: result.stats,
          errors: [],
          warnings: result.warnings,
          cached: result.cached,
          durationMs: result.durationMs,
          toolchain: result.toolchain,
          lastCompiledAt: Date.now(),
          compiledCodeHash,
          message: null,
        });
      } else {
        set({
          status: 'failed',
          hash: result.hash,
          hex: null,
          stats: null,
          errors: result.errors,
          warnings: result.warnings,
          durationMs: result.durationMs,
          lastCompiledAt: Date.now(),
          compiledCodeHash,
          message: null,
        });
      }
    } catch (error) {
      if (id !== requestCounter) return;
      if (error instanceof CompileClientError && error.code === 'aborted') return;

      const message =
        error instanceof CompileClientError
          ? error.message
          : 'The compile could not be completed. Try again.';

      set({
        status: 'error',
        hex: null,
        stats: null,
        errors: [],
        warnings: [],
        message,
        compiledCodeHash: null,
      });
    } finally {
      if (id === requestCounter) controller = null;
    }
  },

  syncStale: (code) => {
    const { status, compiledCodeHash } = get();
    if (status !== 'success' && status !== 'stale') return;
    const current = fingerprint(code);
    const nextStatus: BuildStatus =
      compiledCodeHash !== null && current === compiledCodeHash ? 'success' : 'stale';
    if (nextStatus !== status) set({ status: nextStatus });
  },

  setDrawerOpen: (open) => set({ drawerOpen: open }),
  toggleDrawer: () => set((state) => ({ drawerOpen: !state.drawerOpen })),
  reset: () => {
    controller?.abort();
    requestCounter += 1;
    controller = null;
    set({ ...initialState });
  },
}));

/** True only when a successful build matches the code currently in the editor. */
export function canRun(state: BuildState, code: string): boolean {
  return state.status === 'success' && state.compiledCodeHash === fingerprint(code);
}

/** Why the Run controls are unavailable, or null when they could be enabled. */
export function runBlockReason(state: BuildState, code: string): string | null {
  if (canRun(state, code)) return null;
  if (state.status === 'stale') return 'Code changed since last build';
  if (state.status === 'success') return 'Code changed since last build';
  return 'Compile first';
}
