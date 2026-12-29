import { and, eq, lt, sql } from 'drizzle-orm';
import type { Clock } from '../../application/ports';
import type { RateLimitDecision, RateLimiter, RateLimitOptions } from '../../application/rate-limiter';
import type { Database } from './client';
import { rateLimitWindows } from './schema';
export type PostgresRateLimiterOptions = {
  readonly db: Database;
  readonly clock: Clock;
};
export function createPostgresRateLimiter(options: PostgresRateLimiterOptions): RateLimiter {
  return {
    async consume(bucket: string, key: string, rateLimitOptions: RateLimitOptions): Promise<RateLimitDecision> {
      const { limit, windowSeconds } = rateLimitOptions;
      const windowMs = windowSeconds * 1000;
      const nowMs = options.clock.now().getTime();
      const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
      const windowStart = new Date(windowStartMs);
      const [row] = await options.db
        .insert(rateLimitWindows)
        .values({ bucket, key, windowStart, count: 1 })
        .onConflictDoUpdate({
          target: [rateLimitWindows.bucket, rateLimitWindows.key, rateLimitWindows.windowStart],
          set: { count: sql`${rateLimitWindows.count} + 1` },
        })
        .returning({ count: rateLimitWindows.count });
      await options.db
        .delete(rateLimitWindows)
        .where(and(eq(rateLimitWindows.bucket, bucket), lt(rateLimitWindows.windowStart, windowStart)));
      const count = row?.count ?? 1;
      const allowed = count <= limit;
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((windowStartMs + windowMs - nowMs) / 1000));
      return { allowed, retryAfterSeconds };
    },
  };
}
