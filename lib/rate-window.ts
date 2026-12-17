// A small in-memory limit on how often something may happen in a time window, per key (Cloudflare audit C5). It lives in one
// server instance, so it is a floor, not an exact count across instances; it never forgets a key that is still in its window, so
// sending many new keys cannot wipe the count of an old one (F-47a0b31b5b).

export class WindowCounter {
  private readonly hits = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly windowMs: number,
    private readonly maxKeys = 5000,
  ) {}

  /** Counts one more hit for `key` and returns the count in its window, this hit included. */
  hit(key: string, now: number = Date.now()): number {
    const current = this.hits.get(key);
    const next = current && now - current.start < this.windowMs ? { start: current.start, count: current.count + 1 } : { start: now, count: 1 };
    this.hits.delete(key);
    if (this.hits.size >= this.maxKeys) this.evict(now);
    this.hits.set(key, next);
    return next.count;
  }

  /** The count in `key`'s window now, without adding a hit. */
  peek(key: string, now: number = Date.now()): number {
    const current = this.hits.get(key);
    return current && now - current.start < this.windowMs ? current.count : 0;
  }

  /** Forgets `key`, for example after the right answer. */
  clear(key: string): void {
    this.hits.delete(key);
  }

  get size(): number {
    return this.hits.size;
  }

  // windows that are over go first; when every key is still in its window, the oldest go (a Map keeps the order keys were set in)
  private evict(now: number): void {
    for (const [key, value] of this.hits) if (now - value.start >= this.windowMs) this.hits.delete(key);
    for (const key of this.hits.keys()) {
      if (this.hits.size < this.maxKeys) break;
      this.hits.delete(key);
    }
  }
}

/**
 * The caller's address as the platform saw it. On Vercel, x-vercel-forwarded-for and x-real-ip are set by the platform; the first
 * x-forwarded-for value is what the caller wrote, so it is only the last resort (F-47a0b31b5b).
 */
export function clientAddress(headers: Headers): string {
  const first = (name: string) => headers.get(name)?.split(",")[0]?.trim() || "";
  return first("x-vercel-forwarded-for") || first("x-real-ip") || first("x-forwarded-for") || "unknown";
}
