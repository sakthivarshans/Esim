import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LruCache } from './lru.js';
import type { CompileResult } from '../types.js';

function looksLikeResult(value: unknown): value is CompileResult {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.ok === true) {
    return typeof candidate.hex === 'string' && typeof candidate.hash === 'string';
  }
  if (candidate.ok === false) {
    return Array.isArray(candidate.errors) && typeof candidate.hash === 'string';
  }
  return false;
}

/**
 * Two-tier result cache: an in-memory LRU for the hot path and one JSON file
 * per hash on disk so a restarted container keeps its hits.
 *
 * Only finished builds are stored. Timeouts and internal errors are never
 * written, so a transient failure can never become permanent.
 */
export class ResultCache {
  private readonly memory: LruCache<CompileResult>;

  constructor(
    private readonly dir: string,
    maxEntries: number,
    maxBytes: number
  ) {
    this.memory = new LruCache<CompileResult>(maxEntries, maxBytes);
  }

  async init(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  private file(hash: string): string {
    return join(this.dir, `${hash}.json`);
  }

  async get(hash: string): Promise<CompileResult | null> {
    const hit = this.memory.get(hash);
    if (hit) return hit;

    try {
      const raw = await readFile(this.file(hash), 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!looksLikeResult(parsed)) return null;
      this.memory.set(hash, parsed, Buffer.byteLength(raw));
      return parsed;
    } catch {
      // Missing or corrupt entry is a cache miss, never an error.
      return null;
    }
  }

  async set(hash: string, result: CompileResult): Promise<void> {
    const json = JSON.stringify(result);
    const size = Buffer.byteLength(json);
    this.memory.set(hash, result, size);

    const target = this.file(hash);
    const temp = `${target}.${process.pid}.tmp`;
    try {
      await writeFile(temp, json, 'utf8');
      await rename(temp, target);
    } catch {
      // A read-only or full cache directory must not fail the compile.
      await unlink(temp).catch(() => undefined);
    }
  }

  get memoryEntries(): number {
    return this.memory.size;
  }
}
