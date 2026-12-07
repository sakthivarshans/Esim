import { describe, expect, it } from 'vitest';
import { RequestError, validateCompileBody } from '../../src/validate.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();

function expectRejection(body: unknown, status: number, code: string): RequestError {
  try {
    validateCompileBody(body, config);
  } catch (error) {
    expect(error).toBeInstanceOf(RequestError);
    const requestError = error as RequestError;
    expect(requestError.status).toBe(status);
    expect(requestError.code).toBe(code);
    return requestError;
  }
  throw new Error('expected validateCompileBody to throw');
}

describe('validateCompileBody', () => {
  it('accepts a minimal sketch and defaults the board to uno', () => {
    const result = validateCompileBody({ sketch: 'void setup(){}\nvoid loop(){}' }, config);
    expect(result.board).toBe('uno');
    expect(result.sketch).toBe('void setup(){}\nvoid loop(){}');
  });

  it('normalises CRLF so the same code hashes identically on every platform', () => {
    const result = validateCompileBody({ sketch: 'a\r\nb', board: 'uno' }, config);
    expect(result.sketch).toBe('a\nb');
  });

  it('rejects a non-object body with a specific message', () => {
    const error = expectRejection('hello', 400, 'BAD_REQUEST');
    expect(error.message).toMatch(/JSON object/);
    expect(error.message).toMatch(/string/);
  });

  it('rejects an array body', () => {
    const error = expectRejection([], 400, 'BAD_REQUEST');
    expect(error.message).toMatch(/array/);
  });

  it('rejects a missing sketch field', () => {
    const error = expectRejection({}, 400, 'BAD_REQUEST');
    expect(error.message).toMatch(/"sketch" field/);
  });

  it('rejects a non-string sketch and names the received type', () => {
    const error = expectRejection({ sketch: 42 }, 400, 'BAD_REQUEST');
    expect(error.message).toMatch(/Received number/);
  });

  it('rejects an unsupported board', () => {
    const error = expectRejection({ sketch: 'x', board: 'mega' }, 400, 'BAD_REQUEST');
    expect(error.message).toMatch(/Board "mega" is not supported/);
  });

  it('rejects an empty or whitespace-only sketch', () => {
    expect(expectRejection({ sketch: '   \n\t' }, 400, 'BAD_REQUEST').message).toMatch(/empty/);
  });

  it('rejects a sketch over the byte limit with the real size', () => {
    const huge = 'a'.repeat(config.SKETCH_MAX_BYTES + 1);
    const error = expectRejection({ sketch: huge }, 413, 'SKETCH_TOO_LARGE');
    expect(error.message).toMatch(/64\.0 KB/);
    expect(error.message).toMatch(/64 KB limit/);
  });

  it('counts bytes, not characters, so multi-byte text is measured honestly', () => {
    const emoji = '🙂'.repeat(Math.ceil(config.SKETCH_MAX_BYTES / 4) + 1);
    expect(expectRejection({ sketch: emoji }, 413, 'SKETCH_TOO_LARGE').status).toBe(413);
  });

  it('never echoes the submitted sketch in an error message', () => {
    const secret = 'const char* password = "hunter2";';
    const error = expectRejection({ sketch: secret, board: 'mega' }, 400, 'BAD_REQUEST');
    expect(error.message).not.toContain('hunter2');
  });
});
