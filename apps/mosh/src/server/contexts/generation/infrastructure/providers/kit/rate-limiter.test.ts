import { describe, expect, it } from 'vitest';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { createTokenBucketRateLimiter } from './rate-limiter';
function fakeSleepAdvancing(clock: ReturnType<typeof fixedClock>) {
  return async (ms: number): Promise<void> => {
    clock.advance(ms);
  };
}
describe('createTokenBucketRateLimiter', () => {
  it('lets a burst up to maxTokens through immediately', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const limiter = createTokenBucketRateLimiter({
      maxTokens: 3,
      refillIntervalMs: 1000,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    const order: number[] = [];
    await Promise.all([1, 2, 3].map((n) => limiter.schedule(async () => order.push(n))));
    expect(order).toEqual([1, 2, 3]);
  });
  it('makes a caller past the burst wait for a refill, without a real timer', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const limiter = createTokenBucketRateLimiter({
      maxTokens: 1,
      refillIntervalMs: 500,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    const ranAt: number[] = [];
    const first = limiter.schedule(async () => ranAt.push(clock.now().getTime()));
    const second = limiter.schedule(async () => ranAt.push(clock.now().getTime()));
    await Promise.all([first, second]);
    expect(ranAt).toHaveLength(2);
    expect(ranAt[1] - ranAt[0]).toBeGreaterThanOrEqual(500);
  });
  it('serves callers in FIFO order even when they schedule out of order', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const limiter = createTokenBucketRateLimiter({
      maxTokens: 1,
      refillIntervalMs: 100,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    const order: string[] = [];
    const calls = ['a', 'b', 'c'].map((label) => limiter.schedule(async () => order.push(label)));
    await Promise.all(calls);
    expect(order).toEqual(['a', 'b', 'c']);
  });
  it('paces starts only: a slow run does not block the next caller from acquiring a token', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const limiter = createTokenBucketRateLimiter({
      maxTokens: 2,
      refillIntervalMs: 1000,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    let slowResolved = false;
    const slow = limiter.schedule(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            slowResolved = true;
            resolve();
          }, 0);
        }),
    );
    const fastRanBeforeSlowResolved = limiter.schedule(async () => slowResolved);
    const [, fastSawSlowResolved] = await Promise.all([slow, fastRanBeforeSlowResolved]);
    expect(fastSawSlowResolved).toBe(false);
  });
  it('never exceeds maxTokens even after a long idle period', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const limiter = createTokenBucketRateLimiter({
      maxTokens: 2,
      refillIntervalMs: 100,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    clock.advance(10000);
    const order: number[] = [];
    await limiter.schedule(async () => order.push(1));
    await limiter.schedule(async () => order.push(2));
    const thirdStartedAt = clock.now().getTime();
    await limiter.schedule(async () => order.push(3));
    expect(clock.now().getTime() - thirdStartedAt).toBeGreaterThanOrEqual(100);
  });
});
