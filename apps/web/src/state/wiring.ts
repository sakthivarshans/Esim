import { useBuildStore } from './buildStore';
import { useCodeStore } from './codeStore';
import { fingerprint } from '../build/fingerprint';

let installed = false;

/**
 * Keep the build status honest: any edit after a successful build flips the
 * status to `stale`, and reverting the edit flips it back to `success`.
 */
export function installStoreWiring(): void {
  if (installed) return;
  installed = true;

  useCodeStore.subscribe((state, previous) => {
    if (state.code !== previous.code) {
      useBuildStore.getState().syncStale(state.code);
    }
  });
}

/** True only when a successful build matches the text currently in the editor. */
export function useCanRun(): boolean {
  const status = useBuildStore((s) => s.status);
  const compiledCodeHash = useBuildStore((s) => s.compiledCodeHash);
  const code = useCodeStore((s) => s.code);
  return status === 'success' && compiledCodeHash === fingerprint(code);
}

/** Tooltip for the disabled Run controls. */
export function useRunBlockReason(): string | null {
  const status = useBuildStore((s) => s.status);
  const compiledCodeHash = useBuildStore((s) => s.compiledCodeHash);
  const code = useCodeStore((s) => s.code);

  if (status === 'success' && compiledCodeHash === fingerprint(code)) return null;
  if (status === 'stale') return 'Code changed since last build';
  if (status === 'success') return 'Code changed since last build';
  return 'Compile first';
}
