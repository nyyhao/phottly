import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '../../testing/integration/database';
import { createPostgresRateLimiter } from './rate-limiter';
import { rateLimitWindows } from './schema';
const { db, close } = connectTestDatabase();
afterAll(async () => {
  await db.execute(sql`delete from ${rateLimitWindows} where bucket like 'test:%'`);
  await close();
});
describe('createPostgresRateLimiter', () => {
  it('counts concurrent increments in one window exactly — no lost updates under the upsert', async () => {
    const limiter = createPostgresRateLimiter({ db, clock: { now: () => new Date() } });
    const bucket = 'test:concurrent';
    const key = randomUUID();
    const decisions = await Promise.all(
      Array.from({ length: 25 }, () => limiter.consume(bucket, key, { limit: 10, windowSeconds: 60 })),
    );
    expect(decisions.filter((decision) => decision.allowed)).toHaveLength(10);
    expect(decisions.filter((decision) => !decision.allowed)).toHaveLength(15);
    const [row] = await db.select().from(rateLimitWindows).where(eq(rateLimitWindows.key, key));
    expect(row?.count).toBe(25);
  });
  it('allows again once the next window starts', async () => {
    let now = new Date('2026-01-01T00:00:00.000Z');
    const limiter = createPostgresRateLimiter({ db, clock: { now: () => now } });
    const bucket = 'test:window-reset';
    const key = randomUUID();
    const first = await limiter.consume(bucket, key, { limit: 1, windowSeconds: 60 });
    expect(first.allowed).toBe(true);
    const second = await limiter.consume(bucket, key, { limit: 1, windowSeconds: 60 });
    expect(second.allowed).toBe(false);
    expect(second.retryAfterSeconds).toBeGreaterThan(0);
    now = new Date(now.getTime() + 60000);
    const third = await limiter.consume(bucket, key, { limit: 1, windowSeconds: 60 });
    expect(third.allowed).toBe(true);
  });
  it('sweeps a bucket’s windows older than the current one on write', async () => {
    let now = new Date('2026-01-01T00:00:00.000Z');
    const limiter = createPostgresRateLimiter({ db, clock: { now: () => now } });
    const bucket = 'test:sweep';
    const key = randomUUID();
    await limiter.consume(bucket, key, { limit: 100, windowSeconds: 60 });
    const beforeSweep = await db.select().from(rateLimitWindows).where(eq(rateLimitWindows.bucket, bucket));
    expect(beforeSweep).toHaveLength(1);
    now = new Date(now.getTime() + 120000);
    await limiter.consume(bucket, randomUUID(), { limit: 100, windowSeconds: 60 });
    const afterSweep = await db.select().from(rateLimitWindows).where(eq(rateLimitWindows.bucket, bucket));
    expect(afterSweep).toHaveLength(1);
    expect(afterSweep[0]?.key).not.toBe(key);
  });
});
