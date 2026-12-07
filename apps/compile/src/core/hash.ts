import { createHash } from 'node:crypto';

/**
 * Canonicalise a sketch before it is hashed or compiled.
 *
 * - NUL bytes are removed: they truncate C strings and confuse the compiler.
 * - CRLF and lone CR become LF so the same code typed on Windows and Linux
 *   shares one cache entry.
 *
 * Nothing else is normalised. Whitespace changes are real edits and must
 * produce a different hash, otherwise "stale" detection in the editor lies.
 */
export function normalizeSketch(raw: string): string {
  return raw.replace(/\0/g, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Cache key for a build: the code, the board and the toolchain all matter.
 * A core upgrade must invalidate every previous result.
 */
export function compileHash(normalizedSketch: string, board: string, coreVersion: string): string {
  return sha256Hex(`${normalizedSketch}|${board}|${coreVersion}`);
}
