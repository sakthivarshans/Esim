/**
 * Fast, dependency-free fingerprint of the editor text.
 *
 * Used only to answer "has the code changed since the last successful build?".
 * It is not the server cache key; that is a SHA-256 computed server-side.
 */
export function fingerprint(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return `${normalized.length.toString(36)}-${combined.toString(36)}`;
}
