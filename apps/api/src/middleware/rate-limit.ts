import type { MiddlewareHandler } from 'hono';
import { AppError } from '../lib/errors.js';

interface RateBucket {
  count: number;
  resetAtMs: number;
}

export interface RateLimiterOptions {
  readonly bucket: string;
  readonly maxRequests: number;
  readonly windowMs: number;
  readonly keyFn?: (ip: string) => string;
}

/**
 * Bounded in-memory fixed-window rate limiter suitable for single-instance foundation deployments.
 * Swap to Redis or a shared PostgreSQL table when scaling horizontally across multiple API replicas.
 */
export function createRateLimiter(options: RateLimiterOptions): MiddlewareHandler {
  const buckets = new Map<string, RateBucket>();
  let lastCleanup = Date.now();

  const cleanup = (now: number): void => {
    if (now - lastCleanup < options.windowMs && buckets.size < 2000) {
      return;
    }
    lastCleanup = now;
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAtMs <= now) {
        buckets.delete(key);
      }
    }
  };

  return async (c, next) => {
    const now = Date.now();
    cleanup(now);

    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    const realIp = c.req.header('x-real-ip')?.trim();
    const clientIp = forwarded || realIp || 'local';
    const key = `${options.bucket}:${options.keyFn ? options.keyFn(clientIp) : clientIp}`;

    const existing = buckets.get(key);
    let current: RateBucket;
    if (!existing || existing.resetAtMs <= now) {
      current = { count: 1, resetAtMs: now + options.windowMs };
      buckets.set(key, current);
    } else {
      existing.count += 1;
      current = existing;
    }

    const remaining = Math.max(0, options.maxRequests - current.count);
    c.header('X-RateLimit-Limit', String(options.maxRequests));
    c.header('X-RateLimit-Remaining', String(remaining));

    if (current.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAtMs - now) / 1000));
      c.header('Retry-After', String(retryAfterSeconds));
      throw new AppError(
        'RATE_LIMITED',
        `Too many requests. Please try again in ${retryAfterSeconds} seconds.`,
        429,
      );
    }

    await next();
  };
}
