export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const globalForRateLimit = globalThis as unknown as {
  __cgRateLimitStore?: Map<string, number[]>;
};

const rateLimitStore =
  globalForRateLimit.__cgRateLimitStore ?? new Map<string, number[]>();

if (!globalForRateLimit.__cgRateLimitStore) {
  globalForRateLimit.__cgRateLimitStore = rateLimitStore;
}

const MAX_BUCKET_COUNT = 5000;

function pruneExpiredBuckets(cutoffMs: number): void {
  for (const [bucketKey, timestamps] of rateLimitStore.entries()) {
    const active = timestamps.filter((ts) => ts > cutoffMs);
    if (active.length === 0) {
      rateLimitStore.delete(bucketKey);
    } else if (active.length !== timestamps.length) {
      rateLimitStore.set(bucketKey, active);
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): RateLimitResult {
  if (maxRequests <= 0 || windowMs <= 0) {
    return { allowed: false, remaining: 0, retryAfterSec: 1 };
  }

  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateLimitStore.size > MAX_BUCKET_COUNT) {
    pruneExpiredBuckets(cutoff);
  }

  const existing = rateLimitStore.get(key) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    rateLimitStore.set(key, recent);
    const oldest = recent[0] ?? now;
    const retryAfterMs = Math.max(1000, oldest + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  rateLimitStore.set(key, recent);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
  };
}

export function getRequestClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}
