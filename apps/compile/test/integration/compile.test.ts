import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { createTestApp, closeTestApp, type TestApp } from '../helpers/app.js';

let harness: TestApp;
let nonce = 0;

function sketch(name: string): string {
  return readFileSync(new URL(`../sketches/${name}.ino`, import.meta.url), 'utf8');
}

function unique(source: string): string {
  nonce += 1;
  return `${source}\n// test build ${nonce}\n`;
}

async function post(source: string, board = 'uno') {
  return harness.app.inject({
    method: 'POST',
    url: '/api/compile',
    payload: { sketch: source, board },
  });
}

beforeAll(async () => {
  harness = await createTestApp({
    RATE_LIMIT_PER_MIN: '1000',
    RATE_LIMIT_MISS_PER_MIN: '1000',
  });
});

afterAll(async () => {
  // The brief's "no leaked temp dirs or processes after the full run" item.
  expect(await readdir(harness.config.JOB_DIR)).toEqual([]);
  expect(await compilerProcesses()).toEqual([]);
  await closeTestApp(harness);
});

describe('real compilation — the seven reference sketches', () => {
  const cases = [
    'blink',
    'button-led',
    'pwm',
    'servo',
    'i2c-scan',
    'softserial-echo',
    'motor-encoder',
  ];

  it.each(cases)('%s compiles to a valid Intel HEX with memory stats', async (name) => {
    const response = await post(unique(sketch(name)));
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.ok).toBe(true);
    expect(body.hex).toMatch(/^:[0-9A-F]{2}/);
    expect(body.hex.trimEnd().endsWith(':00000001FF')).toBe(true);
    expect(body.stats.flashBytes).toBeGreaterThan(0);
    expect(body.stats.flashMax).toBe(32256);
    expect(body.stats.ramMax).toBe(2048);
    expect(body.stats.flashPct).toBe(Math.floor((body.stats.flashBytes / 32256) * 100));
    expect(body.stats.ramPct).toBe(Math.floor((body.stats.ramBytes / 2048) * 100));
    expect(body.toolchain.core).toMatch(/^arduino:avr@\d/);
    expect(body.toolchain.cli).toMatch(/^\d/);
    expect(body.durationMs).toBeGreaterThan(0);
    expect(body.warnings).toEqual([]);
  });

  it('Blink matches the reference size exactly', async () => {
    const response = await post(unique(sketch('blink')));
    const body = response.json();
    expect(body.stats).toMatchObject({ flashBytes: 924, ramBytes: 9 });
  });
});

describe('real compilation — diagnostics', () => {
  it('reports a missing semicolon on the statement line', async () => {
    const body = (await post(unique(sketch('error-semicolon')))).json();
    expect(body.ok).toBe(false);
    expect(body.hex).toBeUndefined();
    expect(body.errors[0]).toMatchObject({
      line: 4,
      severity: 'error',
      file: 'sketch.ino',
    });
    expect(body.errors[0].message).toMatch(/expected ';'/);
    expect(body.errors[0].hint).toMatch(/semicolon/);
  });

  it('reports an undeclared variable on the exact line and column', async () => {
    const body = (await post(unique(sketch('error-undeclared')))).json();
    expect(body.ok).toBe(false);
    expect(body.errors[0]).toMatchObject({
      line: 6,
      col: 16,
      message: "'ledPin' was not declared in this scope",
    });
  });

  it('turns a missing loop() into one friendly error at line 1', async () => {
    const body = (await post(unique(sketch('missing-loop')))).json();
    expect(body.ok).toBe(false);
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0]).toMatchObject({
      line: 1,
      message: 'Your sketch needs a setup() and a loop() function.',
    });
  });

  it('keeps warnings while still returning a HEX', async () => {
    const body = (await post(unique(sketch('warning-only')))).json();
    expect(body.ok).toBe(true);
    expect(body.hex).toBeTruthy();
    expect(body.warnings.length).toBeGreaterThanOrEqual(1);
    expect(body.warnings[0]).toMatchObject({ severity: 'warning', file: 'sketch.ino' });
  });

  it('never leaks a server path in a diagnostic', async () => {
    const body = (await post(unique(sketch('error-undeclared')))).json();
    const text = JSON.stringify(body);
    expect(text).not.toMatch(/\/tmp\/jobs/);
    expect(text).not.toMatch(/\/var\/lib/);
    expect(text).not.toMatch(/\/usr\//);
  });
});

describe('real compilation — cache and single flight', () => {
  it('serves the second identical build from the cache', async () => {
    const source = unique(sketch('blink'));

    const first = (await post(source)).json();
    const second = (await post(source)).json();

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(second.hash).toBe(first.hash);
    expect(second.hex).toBe(first.hex);
    expect(second.durationMs).toBeLessThan(first.durationMs + 2000);
  });

  it('builds a warmed sketch in under 2 s and a cached repeat in under 50 ms', async () => {
    // The AVR core is already in the image's build cache by now, which is the
    // steady state the brief asks about ("warmed").
    const source = unique(sketch('blink'));

    const first = (await post(source)).json();
    expect(first.cached).toBe(false);
    expect(first.durationMs).toBeLessThan(2000);

    const second = (await post(source)).json();
    expect(second.cached).toBe(true);
    expect(second.durationMs).toBeLessThan(50);
  });

  it('compiles two simultaneous identical requests once', async () => {
    const source = unique(sketch('blink'));
    const before = harness.services.singleFlight.joinedCount;

    const [a, b] = await Promise.all([post(source), post(source)]);
    const first = a.json();
    const second = b.json();

    expect(a.statusCode).toBe(200);
    expect(b.statusCode).toBe(200);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(second.hash).toBe(first.hash);
    expect(harness.services.singleFlight.joinedCount).toBe(before + 1);
  });
});

describe('real compilation — hostile input', () => {
  it('rejects a forbidden include before starting the compiler', async () => {
    const response = await post(sketch('forbidden-include'));
    expect(response.statusCode).toBe(422);

    const body = response.json();
    expect(body.error.code).toBe('FORBIDDEN_INCLUDE');
    expect(body.error.message).toMatch(/^Line 1:/);
    expect(body.error.message).toMatch(/Quoted includes are not allowed/);
  });

  it('rejects a sketch over 64 KB with 413', async () => {
    const response = await post(`// ${'x'.repeat(70 * 1024)}\nvoid setup(){}\nvoid loop(){}`);
    expect(response.statusCode).toBe(413);
    expect(response.json().error.code).toBe('SKETCH_TOO_LARGE');
  });

  it('removes NUL bytes instead of passing them to the compiler', async () => {
    const source = unique('void setup() {}\nvoid loop() {}\n// \u0000 hidden NUL\n');
    const body = (await post(source)).json();
    expect(body.ok).toBe(true);
  });
});

describe('real compilation — timeout', () => {
  it(
    'stops a pathological build at 15 s, removes the job directory and leaves no processes',
    async () => {
      const timeoutApp = await createTestApp({
        COMPILE_TIMEOUT_MS: '15000',
        RATE_LIMIT_PER_MIN: '1000',
        RATE_LIMIT_MISS_PER_MIN: '1000',
      });

      const startedAt = Date.now();
      const response = await timeoutApp.app.inject({
        method: 'POST',
        url: '/api/compile',
        payload: { sketch: sketch('slow'), board: 'uno' },
      });
      const elapsed = Date.now() - startedAt;

      expect(response.statusCode).toBe(504);
      expect(response.json().error.code).toBe('COMPILE_TIMEOUT');
      expect(elapsed).toBeGreaterThanOrEqual(14_000);
      expect(elapsed).toBeLessThan(30_000);

      // The finally block must have removed the job directory.
      expect(await readdir(timeoutApp.config.JOB_DIR)).toEqual([]);

      // The whole process group must be gone, not just arduino-cli.
      const orphans = await compilerProcesses();
      expect(orphans).toEqual([]);

      await closeTestApp(timeoutApp);
    },
    40_000
  );
});

/** Scan /proc for leftover avr-g++/cc1plus processes. Linux-only, as the image is. */
async function compilerProcesses(): Promise<string[]> {
  const found: string[] = [];
  let pids: string[];
  try {
    pids = await readdir('/proc');
  } catch {
    return found;
  }

  for (const pid of pids) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const cmdline = await readFile(`/proc/${pid}/cmdline`, 'utf8');
      if (/cc1plus|avr-g\+\+/.test(cmdline)) {
        found.push(`${pid}: ${cmdline.replace(/\0/g, ' ')}`);
      }
    } catch {
      // The process exited between readdir and readFile.
    }
  }
  return found;
}
