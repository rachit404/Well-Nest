import 'server-only';

type Bucket = { count: number; resetAt: number };
type RateLimitPolicy = { limit: number; windowMs: number };

const globalWithBuckets = globalThis as typeof globalThis & { wellnestRateLimitBuckets?: Map<string, Bucket> };
const buckets = (globalWithBuckets.wellnestRateLimitBuckets ??= new Map<string, Bucket>());

/** Counts an attempt in a fixed window. In-memory only, so it resets when the process restarts. */
export function consumeRateLimit(key: string, policy: RateLimitPolicy): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + policy.windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  current.count += 1;
  const retryAfterSeconds = Math.ceil((current.resetAt - now) / 1000);
  return { allowed: current.count <= policy.limit, retryAfterSeconds };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}
