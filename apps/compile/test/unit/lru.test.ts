import { describe, expect, it } from 'vitest';
import { LruCache } from '../../src/core/lru.js';

describe('LruCache', () => {
  it('returns undefined for a missing key', () => {
    const cache = new LruCache<string>(2, 100);
    expect(cache.get('nope')).toBeUndefined();
  });

  it('evicts the least recently used entry when the entry cap is hit', () => {
    const cache = new LruCache<string>(2, 100);
    cache.set('a', 'A', 1);
    cache.set('b', 'B', 1);
    cache.get('a'); // touch a so b becomes the oldest
    cache.set('c', 'C', 1);

    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe('A');
    expect(cache.get('c')).toBe('C');
    expect(cache.size).toBe(2);
  });

  it('evicts by total bytes, not only by entry count', () => {
    const cache = new LruCache<string>(100, 10);
    cache.set('a', 'A', 6);
    cache.set('b', 'B', 6);

    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('B');
    expect(cache.byteSize).toBe(6);
  });

  it('refuses to store an entry larger than the whole budget', () => {
    const cache = new LruCache<string>(10, 10);
    cache.set('huge', 'H', 11);
    expect(cache.get('huge')).toBeUndefined();
    expect(cache.byteSize).toBe(0);
  });

  it('replaces an existing key without double-counting its bytes', () => {
    const cache = new LruCache<string>(10, 100);
    cache.set('a', 'A', 10);
    cache.set('a', 'A2', 4);

    expect(cache.get('a')).toBe('A2');
    expect(cache.byteSize).toBe(4);
    expect(cache.size).toBe(1);
  });

  it('clear drops every entry and resets the byte count', () => {
    const cache = new LruCache<string>(10, 100);
    cache.set('a', 'A', 10);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.byteSize).toBe(0);
  });
});
