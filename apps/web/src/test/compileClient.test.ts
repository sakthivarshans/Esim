import { describe, expect, it, vi } from 'vitest';
import { compile, CompileClientError } from '../build/compileClient';
import type { CompileFailure, CompileSuccess } from '../build/types';

const SUCCESS: CompileSuccess = {
  ok: true,
  hash: 'a'.repeat(64),
  cached: false,
  hex: ':00000001FF',
  stats: { flashBytes: 924, flashMax: 32256, flashPct: 2, ramBytes: 9, ramMax: 2048, ramPct: 0 },
  warnings: [],
  durationMs: 900,
  toolchain: { core: 'arduino:avr@1.8.6', cli: '1.1.1' },
};

const FAILURE: CompileFailure = {
  ok: false,
  hash: 'b'.repeat(64),
  errors: [
    { line: 4, col: 1, severity: 'error', message: "expected ';'", file: 'sketch.ino' },
  ],
  warnings: [],
  durationMs: 800,
};

function response(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
  } as unknown as Response;
}

function brokenJson(status: number): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => null },
    json: async () => {
      throw new SyntaxError('Unexpected token <');
    },
  } as unknown as Response;
}

const noWait = async () => undefined;
const signal = () => new AbortController().signal;

describe('compile client — success', () => {
  it('posts the sketch and returns the parsed result', async () => {
    const fetchImpl = vi.fn(async () => response(200, SUCCESS));
    const result = await compile('void setup(){}', { signal: signal(), fetchImpl });

    expect(result).toEqual(SUCCESS);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/compile');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ sketch: 'void setup(){}', board: 'uno' });
  });

  it('returns a build failure as data, not an exception', async () => {
    const result = await compile('bad', {
      signal: signal(),
      fetchImpl: async () => response(200, FAILURE),
    });
    expect(result.ok).toBe(false);
  });
});

describe('compile client — retries', () => {
  it('retries once after a 429 and reports the wait', async () => {
    const fetchImpl = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(response(429, { error: { code: 'RATE_LIMITED', message: 'slow down' } }, { 'retry-after': '3' }))
      .mockResolvedValueOnce(response(200, SUCCESS));

    const onRetry = vi.fn();
    const delay = vi.fn(noWait);
    const result = await compile('x', { signal: signal(), fetchImpl, onRetry, delay });

    expect(result).toEqual(SUCCESS);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledWith(3);
    expect(delay).toHaveBeenCalledWith(3000, expect.anything());
  });

  it('retries once after a 503 and falls back to 5 seconds without Retry-After', async () => {
    const fetchImpl = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(response(503, { error: { code: 'BUSY', message: 'busy' } }))
      .mockResolvedValueOnce(response(200, SUCCESS));

    const delay = vi.fn(noWait);
    await compile('x', { signal: signal(), fetchImpl, delay });
    expect(delay).toHaveBeenCalledWith(5000, expect.anything());
  });

  it('gives up after the single retry', async () => {
    const fetchImpl = vi.fn(async () => response(503, { error: { code: 'BUSY', message: 'busy' } }));
    const delay = vi.fn(noWait);

    await expect(compile('x', { signal: signal(), fetchImpl, delay })).rejects.toMatchObject({
      code: 'busy',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('compile client — human errors', () => {
  it('explains a network failure', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });

    await expect(compile('x', { signal: signal(), fetchImpl })).rejects.toMatchObject({
      code: 'network',
      message: 'Cannot reach the compile server. Check your connection.',
    });
  });

  it('explains a timeout', async () => {
    await expect(
      compile('x', { signal: signal(), fetchImpl: async () => response(504, {}) })
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('explains a malformed JSON response', async () => {
    await expect(
      compile('x', { signal: signal(), fetchImpl: async () => brokenJson(200) })
    ).rejects.toMatchObject({ code: 'malformed' });
  });

  it('rejects a 200 whose body is not a compile result', async () => {
    await expect(
      compile('x', { signal: signal(), fetchImpl: async () => response(200, { hello: 'world' }) })
    ).rejects.toMatchObject({ code: 'malformed' });
  });

  it('uses the server message for a rejected request', async () => {
    await expect(
      compile('x', {
        signal: signal(),
        fetchImpl: async () =>
          response(422, {
            error: {
              code: 'FORBIDDEN_INCLUDE',
              message: 'Line 1: #include "/etc/passwd" cannot be used here.',
            },
          }),
      })
    ).rejects.toMatchObject({
      code: 'server',
      message: 'Line 1: #include "/etc/passwd" cannot be used here.',
    });
  });

  it('maps 413 to the size message', async () => {
    await expect(
      compile('x', { signal: signal(), fetchImpl: async () => response(413, {}) })
    ).rejects.toMatchObject({ code: 'too-large' });
  });

  it('rejects an oversized sketch before making a request', async () => {
    const fetchImpl = vi.fn(async () => response(200, SUCCESS));
    const sketch = 'a'.repeat(64 * 1024 + 1);

    await expect(compile(sketch, { signal: signal(), fetchImpl })).rejects.toMatchObject({
      code: 'too-large',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reports cancellation as an abort, not a network error', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      compile('x', {
        signal: controller.signal,
        fetchImpl: async () => {
          throw new DOMException('aborted', 'AbortError');
        },
      })
    ).rejects.toMatchObject({ code: 'aborted' });
  });

  it('exposes a typed error class', async () => {
    try {
      await compile('x', {
        signal: signal(),
        fetchImpl: async () => {
          throw new TypeError('offline');
        },
      });
      throw new Error('expected a CompileClientError');
    } catch (error) {
      expect(error).toBeInstanceOf(CompileClientError);
    }
  });
});
