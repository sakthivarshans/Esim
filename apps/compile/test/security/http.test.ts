import { readFileSync } from 'node:fs';
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { createTestApp, closeTestApp, type TestApp } from '../helpers/app.js';

const BLINK = readFileSync(new URL('../sketches/blink.ino', import.meta.url), 'utf8');

let harness: TestApp;

beforeAll(async () => {
  harness = await createTestApp({
    RATE_LIMIT_PER_MIN: '2',
    RATE_LIMIT_MISS_PER_MIN: '1000',
    TRUST_PROXY: 'false',
    ALLOWED_ORIGIN: 'http://localhost:5173',
  });
  // Warm the cache so the rate-limit tests never spend time compiling.
  await harness.app.inject({
    method: 'POST',
    url: '/api/compile',
    payload: { sketch: BLINK, board: 'uno' },
  });
});

afterAll(async () => {
  await closeTestApp(harness);
});

function compile(payload: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/compile',
    headers,
    payload: payload as string | object,
  });
}

describe('health and version', () => {
  it('reports toolchain, queue depth and cache size', async () => {
    const response = await harness.app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.ok).toBe(true);
    expect(body.toolchain.core).toMatch(/^arduino:avr@/);
    expect(body.toolchain.fqbn).toBe('arduino:avr:uno');
    expect(body.queue).toMatchObject({ concurrency: 2, maxQueue: 100 });
    expect(body.cache.entries).toBeGreaterThanOrEqual(1);
  });

  it('reports the version and limits', async () => {
    const body = (await harness.app.inject({ method: 'GET', url: '/version' })).json();
    expect(body.board).toBe('uno');
    expect(body.limits.sketchBytes).toBe(65536);
    expect(body.limits.timeoutMs).toBe(15000);
  });
});

describe('request validation', () => {
  it('returns 400 for malformed JSON', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/compile',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('BAD_REQUEST');
  });

  it('returns 400 for an unsupported media type instead of a 500', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/compile',
      headers: { 'content-type': 'application/xml' },
      payload: '<sketch/>',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.message).toMatch(/Content-Type: application\/json/);
  });

  it('returns 400 for a body with no sketch', async () => {
    const response = await compile({ board: 'uno' });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.message).toMatch(/"sketch" field/);
  });

  it('returns 400 for an unsupported board', async () => {
    const response = await compile({ sketch: 'void setup(){}', board: 'mega' });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.message).toMatch(/Board "mega" is not supported/);
  });

  it('returns 413 for a body larger than the 80 KB limit', async () => {
    const response = await compile(`{"sketch":"${'x'.repeat(90 * 1024)}","board":"uno"}`, {
      'content-type': 'application/json',
    });
    expect(response.statusCode).toBe(413);
    expect(response.json().error.code).toBe('SKETCH_TOO_LARGE');
  });

  it('returns 404 with the shared error shape for an unknown route', async () => {
    const response = await harness.app.inject({ method: 'GET', url: '/api/nope' });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('BAD_REQUEST');
  });
});

describe('security headers and CORS', () => {
  it('sets hardening headers on every response', async () => {
    const response = await harness.app.inject({ method: 'GET', url: '/health' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['content-security-policy']).toMatch(/default-src 'none'/);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('allows the configured origin', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://localhost:5173' },
    });
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not allow any other origin', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.example' },
    });
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers a preflight request', async () => {
    const response = await harness.app.inject({
      method: 'OPTIONS',
      url: '/api/compile',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type',
      },
    });
    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-methods']).toMatch(/POST/);
  });
});

describe('rate limiting', () => {
  it('returns 429 with Retry-After once the budget is spent', async () => {
    // beforeAll consumed one request; this is the second and third.
    await compile({ sketch: BLINK, board: 'uno' });
    const response = await compile({ sketch: BLINK, board: 'uno' });

    expect(response.statusCode).toBe(429);
    expect(response.json().error.code).toBe('RATE_LIMITED');
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('ignores X-Forwarded-For unless TRUST_PROXY is on', async () => {
    // The limiter is already exhausted for this socket address, so a spoofed
    // header must not buy another request.
    const response = await compile(
      { sketch: BLINK, board: 'uno' },
      { 'x-forwarded-for': '203.0.113.7' }
    );
    expect(response.statusCode).toBe(429);
  });
});

describe('no leakage', () => {
  it('never echoes the whole sketch or a server path in an error', async () => {
    const secret = 'const char* password = "hunter2";';
    const response = await compile({ sketch: secret, board: 'mega' });
    const text = response.body;

    expect(text).not.toContain('hunter2');
    expect(text).not.toMatch(/\/tmp\//);
    expect(text).not.toMatch(/\/var\/lib/);
  });
});
