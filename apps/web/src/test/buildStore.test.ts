import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompileResult } from '../build/types';
import { CompileClientError } from '../build/compileClient';
import { useCodeStore } from '../state/codeStore';
import { useBuildStore, canRun, runBlockReason } from '../state/buildStore';
import { fingerprint } from '../build/fingerprint';
import { installStoreWiring } from '../state/wiring';

vi.mock('../build/compileClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../build/compileClient')>();
  return { ...actual, compile: vi.fn() };
});

const { compile: requestCompile } = await import('../build/compileClient');
const mockedCompile = vi.mocked(requestCompile);

const SKETCH = 'void setup() {}\nvoid loop() {}\n';

const SUCCESS: CompileResult = {
  ok: true,
  hash: 'a'.repeat(64),
  cached: false,
  hex: ':00000001FF',
  stats: { flashBytes: 924, flashMax: 32256, flashPct: 2, ramBytes: 9, ramMax: 2048, ramPct: 0 },
  warnings: [],
  durationMs: 900,
  toolchain: { core: 'arduino:avr@1.8.6', cli: '1.1.1' },
};

const FAILURE: CompileResult = {
  ok: false,
  hash: 'b'.repeat(64),
  errors: [
    { line: 4, col: 1, severity: 'error', message: "expected ';'", file: 'sketch.ino', hint: 'Add a semicolon.' },
  ],
  warnings: [],
  durationMs: 800,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  mockedCompile.mockReset();
  useCodeStore.getState().setCode(SKETCH);
  useBuildStore.getState().reset();
});

describe('build state machine', () => {
  it('starts idle with no HEX', () => {
    const state = useBuildStore.getState();
    expect(state.status).toBe('idle');
    expect(state.hex).toBeNull();
    expect(canRun(state, SKETCH)).toBe(false);
    expect(runBlockReason(state, SKETCH)).toBe('Compile first');
  });

  it('goes idle → compiling → success and stores the HEX', async () => {
    mockedCompile.mockResolvedValue(SUCCESS);

    const run = useBuildStore.getState().compile();
    expect(useBuildStore.getState().status).toBe('compiling');
    await run;

    const state = useBuildStore.getState();
    expect(state.status).toBe('success');
    expect(state.hex).toBe(SUCCESS.hex);
    expect(state.stats).toEqual(SUCCESS.stats);
    expect(state.compiledCodeHash).toBe(fingerprint(SKETCH));
    expect(canRun(state, SKETCH)).toBe(true);
    expect(runBlockReason(state, SKETCH)).toBeNull();
  });

  it('clears a previous HEX as soon as a new build starts', async () => {
    mockedCompile.mockResolvedValue(SUCCESS);
    await useBuildStore.getState().compile();
    expect(useBuildStore.getState().hex).not.toBeNull();

    const pending = deferred<CompileResult>();
    mockedCompile.mockReturnValue(pending.promise);
    const run = useBuildStore.getState().compile();

    expect(useBuildStore.getState().status).toBe('compiling');
    expect(useBuildStore.getState().hex).toBeNull();
    expect(useBuildStore.getState().stats).toBeNull();

    pending.resolve(FAILURE);
    await run;
  });

  it('goes to failed with diagnostics and no HEX', async () => {
    mockedCompile.mockResolvedValue(FAILURE);
    await useBuildStore.getState().compile();

    const state = useBuildStore.getState();
    expect(state.status).toBe('failed');
    expect(state.hex).toBeNull();
    expect(state.errors).toEqual(FAILURE.errors);
    expect(canRun(state, SKETCH)).toBe(false);
  });

  it('goes to error with a human message when the request fails', async () => {
    mockedCompile.mockRejectedValue(
      new CompileClientError('Cannot reach the compile server. Check your connection.', 'network')
    );
    await useBuildStore.getState().compile();

    const state = useBuildStore.getState();
    expect(state.status).toBe('error');
    expect(state.hex).toBeNull();
    expect(state.message).toBe('Cannot reach the compile server. Check your connection.');
  });

  it('marks a successful build stale after an edit and restores it when reverted', async () => {
    mockedCompile.mockResolvedValue(SUCCESS);
    await useBuildStore.getState().compile();
    expect(useBuildStore.getState().status).toBe('success');

    useBuildStore.getState().syncStale(`${SKETCH}// edit\n`);
    expect(useBuildStore.getState().status).toBe('stale');
    expect(canRun(useBuildStore.getState(), `${SKETCH}// edit\n`)).toBe(false);
    expect(runBlockReason(useBuildStore.getState(), `${SKETCH}// edit\n`)).toBe(
      'Code changed since last build'
    );

    useBuildStore.getState().syncStale(SKETCH);
    expect(useBuildStore.getState().status).toBe('success');
    expect(canRun(useBuildStore.getState(), SKETCH)).toBe(true);
  });

  it('ignores a late response from a superseded build', async () => {
    const first = deferred<CompileResult>();
    const second = deferred<CompileResult>();

    mockedCompile.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const runA = useBuildStore.getState().compile();
    const runB = useBuildStore.getState().compile();

    second.resolve(FAILURE);
    await runB;
    expect(useBuildStore.getState().status).toBe('failed');

    first.resolve(SUCCESS);
    await runA;

    // The first (cancelled) result must not overwrite the second one.
    expect(useBuildStore.getState().status).toBe('failed');
    expect(useBuildStore.getState().hex).toBeNull();
  });

  it('does not treat a cancelled build as an error', async () => {
    mockedCompile.mockImplementation(
      (_sketch, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () =>
            reject(new CompileClientError('Compile cancelled.', 'aborted'))
          );
        })
    );

    const runA = useBuildStore.getState().compile();
    void useBuildStore.getState().compile();
    await runA;

    expect(useBuildStore.getState().status).toBe('compiling');
    useBuildStore.getState().reset();
    expect(useBuildStore.getState().status).toBe('idle');
  });

  it('opens and closes the Build Output drawer', () => {
    expect(useBuildStore.getState().drawerOpen).toBe(false);
    useBuildStore.getState().toggleDrawer();
    expect(useBuildStore.getState().drawerOpen).toBe(true);
    useBuildStore.getState().setDrawerOpen(false);
    expect(useBuildStore.getState().drawerOpen).toBe(false);
  });

  it('reset returns to the initial state and cancels in-flight work', () => {
    useBuildStore.setState({ status: 'success', hex: ':1', message: 'x' });
    useBuildStore.getState().reset();
    expect(useBuildStore.getState()).toMatchObject({
      status: 'idle',
      hex: null,
      message: null,
      errors: [],
    });
  });
});

describe('store wiring', () => {
  it('flips success to stale when the editor text changes', async () => {
    installStoreWiring();
    mockedCompile.mockResolvedValue(SUCCESS);
    await useBuildStore.getState().compile();

    useCodeStore.getState().setCode(`${SKETCH}// changed\n`);
    expect(useBuildStore.getState().status).toBe('stale');

    useCodeStore.getState().setCode(SKETCH);
    expect(useBuildStore.getState().status).toBe('success');
  });
});
