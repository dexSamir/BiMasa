import {createHash} from 'node:crypto';
import {readFile, stat} from 'node:fs/promises';

/** Bounded process-local LRU. Callers must authorize before lookup or validation. */
export function privateImages(maxBytes = 4 * 1024 * 1024, maxEntries = 64) {
  const cache = new Map<string, {bytes:Buffer; etag:string; stamp:string}>();
  let size = 0;
  return async (path:string) => {
    const info = await stat(path);
    const stamp = `${info.mtimeMs}:${info.ctimeMs}:${info.size}`;
    const cached = cache.get(path);
    if (cached?.stamp === stamp) {
      cache.delete(path); cache.set(path, cached);
      return cached;
    }
    if (cached) { size -= cached.bytes.length; cache.delete(path); }
    const bytes = await readFile(path);
    const value = {bytes, stamp, etag:`"${createHash('sha256').update(bytes).digest('hex')}"`};
    if (bytes.length <= maxBytes) {
      while (cache.size && (size + bytes.length > maxBytes || cache.size >= maxEntries)) {
        const oldest = cache.keys().next().value!;
        size -= cache.get(oldest)!.bytes.length;
        cache.delete(oldest);
      }
      cache.set(path, value); size += bytes.length;
    }
    return value;
  };
}

export function matchesEtag(header:string | undefined, etag:string) {
  return header?.split(',').some(tag => tag.trim() === '*' || tag.trim().replace(/^W\//, '') === etag) ?? false;
}
