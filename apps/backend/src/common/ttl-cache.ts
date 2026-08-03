/**
 * Minimal in-memory TTL cache.
 *
 * Used by the external integration clients (geocoding, OSRM) to avoid
 * hammering third-party services on repeated identical requests. Keys map
 * to `{ value, expiresAt }`; entries past `ttlMs` are treated as misses and
 * evicted lazily on access (design decision: in-memory Map cache, no Redis
 * for the MVP).
 *
 * Not thread-safe in the concurrency sense, but JavaScript is single
 * threaded per process so a plain `Map` is sufficient here.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, { value: T; expiresAt: number }>();

  constructor(private readonly ttlMs: number) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T): void {
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  clear(): void {
    this.store.clear();
  }

  /** Current number of non-expired entries (mainly for testing/inspection). */
  get size(): number {
    return this.store.size;
  }
}