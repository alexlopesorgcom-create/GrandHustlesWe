/**
 * Sliding-window rate limiter.
 * The in-memory store is per-process: correct for a single server and for tests, but on
 * serverless (several instances) it only limits per instance. Production should provide a
 * shared store (Redis/Upstash/Postgres) implementing RateLimitStore — see docs/SECURITY.md.
 */
export interface RateLimitStore {
  /** Record a hit and return the timestamps (ms) of hits inside the window, including this one. */
  hit(key: string, now: number, windowMs: number): Promise<number[]> | number[];
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, number[]>();
  constructor(private readonly maxKeys = 10_000) {}

  hit(key: string, now: number, windowMs: number): number[] {
    const since = now - windowMs;
    const hits = (this.buckets.get(key) ?? []).filter((t) => t > since);
    hits.push(now);
    this.buckets.delete(key);
    this.buckets.set(key, hits); // re-insert → LRU order
    if (this.buckets.size > this.maxKeys) {
      const oldest = this.buckets.keys().next().value;
      if (oldest !== undefined) this.buckets.delete(oldest);
    }
    return hits;
  }
}

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class RateLimiter {
  constructor(
    private readonly rule: RateLimitRule,
    private readonly store: RateLimitStore = new MemoryRateLimitStore(),
  ) {}

  async check(key: string, now = Date.now()): Promise<RateLimitResult> {
    const hits = await this.store.hit(key, now, this.rule.windowMs);
    const allowed = hits.length <= this.rule.limit;
    const oldest = hits[0] ?? now;
    return {
      allowed,
      remaining: Math.max(0, this.rule.limit - hits.length),
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((oldest + this.rule.windowMs - now) / 1000)),
    };
  }
}
