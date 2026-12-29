import type { Clock } from '@/server/kernel/application/ports';
export type Sleep = (ms: number) => Promise<void>;
export interface RateLimiter {
  schedule<T>(run: () => Promise<T>): Promise<T>;
}
export type TokenBucketOptions = {
  readonly maxTokens: number;
  readonly refillIntervalMs: number;
  readonly clock?: Clock;
  readonly sleep?: Sleep;
};
export function createTokenBucketRateLimiter(options: TokenBucketOptions): RateLimiter {
  const clock = options.clock ?? { now: () => new Date() };
  const sleep = options.sleep ?? defaultSleep;
  let tokens = options.maxTokens;
  let lastRefillAt = clock.now().getTime();
  let queue: Promise<void> = Promise.resolve();
  function refill(): void {
    const now = clock.now().getTime();
    const elapsedMs = now - lastRefillAt;
    const gained = Math.floor(elapsedMs / options.refillIntervalMs);
    if (gained > 0) {
      tokens = Math.min(options.maxTokens, tokens + gained);
      lastRefillAt = now - (elapsedMs % options.refillIntervalMs);
    }
  }
  async function acquire(): Promise<void> {
    for (;;) {
      refill();
      if (tokens >= 1) {
        tokens -= 1;
        return;
      }
      const waitMs = options.refillIntervalMs - (clock.now().getTime() - lastRefillAt);
      await sleep(Math.max(0, waitMs));
    }
  }
  return {
    schedule(run) {
      const turn = queue.then(acquire);
      queue = turn.then(
        () => undefined,
        () => undefined,
      );
      return turn.then(run);
    },
  };
}
function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export type TaskRateLimits = {
  readonly submitBurst: number;
  readonly submitWindowMs: number;
  readonly statusBurst: number;
  readonly statusPerSecond: number;
};
export type TaskRateLimiters = {
  readonly submitLimiter: RateLimiter;
  readonly statusLimiter: RateLimiter;
};
export function createTaskRateLimiters(
  limits: TaskRateLimits,
  timing: {
    readonly clock?: Clock;
    readonly sleep?: Sleep;
  } = {},
): TaskRateLimiters {
  return {
    submitLimiter: createTokenBucketRateLimiter({
      maxTokens: limits.submitBurst,
      refillIntervalMs: limits.submitWindowMs / limits.submitBurst,
      ...timing,
    }),
    statusLimiter: createTokenBucketRateLimiter({
      maxTokens: limits.statusBurst,
      refillIntervalMs: 1000 / limits.statusPerSecond,
      ...timing,
    }),
  };
}
