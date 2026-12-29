import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { pollUntilDone, type ProviderTaskClient, type ProviderTaskStatus } from './poll';
function fakeSleepAdvancing(clock: ReturnType<typeof fixedClock>) {
  return async (ms: number): Promise<void> => {
    clock.advance(ms);
  };
}
function statusSequence(statuses: readonly ProviderTaskStatus[]): Pick<ProviderTaskClient, 'status'> {
  let index = 0;
  return {
    status: async () => {
      const status = statuses[Math.min(index, statuses.length - 1)];
      index += 1;
      return status;
    },
  };
}
describe('pollUntilDone', () => {
  it('returns the first non-pending status', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const client = statusSequence([
      { kind: 'pending' },
      { kind: 'pending' },
      { kind: 'succeeded', urls: ['https://out/1.png'] },
    ]);
    const result = await pollUntilDone(client, 'task-1', {
      timeoutMs: 60000,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    expect(result).toEqual({ kind: 'succeeded', urls: ['https://out/1.png'] });
  });
  it('passes through a failed status with its detail', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const client = statusSequence([{ kind: 'failed', detail: 'provider says no', refusedByProvider: false }]);
    const result = await pollUntilDone(client, 'task-1', {
      timeoutMs: 60000,
      clock,
      sleep: fakeSleepAdvancing(clock),
    });
    expect(result).toEqual({ kind: 'failed', detail: 'provider says no', refusedByProvider: false });
  });
  it("follows today's schedule: 5s until 30s elapsed, then x1.5 per poll, capped at 20s", async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const sleepCalls: number[] = [];
    const sleep = async (ms: number) => {
      sleepCalls.push(ms);
      clock.advance(ms);
    };
    const pendingRun: ProviderTaskStatus[] = Array.from({ length: 13 }, () => ({ kind: 'pending' }));
    const client = statusSequence([...pendingRun, { kind: 'succeeded', urls: ['u'] }]);
    await pollUntilDone(client, 'task-1', { timeoutMs: 60 * 60000, clock, sleep });
    expect(sleepCalls.slice(0, 7)).toEqual([5000, 5000, 5000, 5000, 5000, 5000, 5000]);
    expect(sleepCalls[7]).toBe(7500);
    expect(sleepCalls[8]).toBe(11250);
    expect(sleepCalls.at(-1)).toBe(20000);
    expect(Math.max(...sleepCalls)).toBeLessThanOrEqual(20000);
  });
  it('throws AppError unavailable on timeout, so the queue retries and resumes the same task', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const client = statusSequence([{ kind: 'pending' }]);
    const error = await pollUntilDone(client, 'task-1', {
      timeoutMs: 1000,
      clock,
      sleep: fakeSleepAdvancing(clock),
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('stops waiting once the signal is aborted', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const controller = new AbortController();
    controller.abort();
    const client = statusSequence([{ kind: 'pending' }]);
    const error = await pollUntilDone(client, 'task-1', {
      timeoutMs: 60000,
      clock,
      sleep: fakeSleepAdvancing(clock),
      signal: controller.signal,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
});
