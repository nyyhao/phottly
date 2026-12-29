import { describe, expect, it, vi } from 'vitest';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { AppError } from '@/server/kernel/domain/errors';
import type { ProviderTask } from '../../../application/ports';
import type { RenderControl } from '../contracts';
import { renderThroughChain, type RouteLeg } from './route-chain';
import { ProviderSubmitFailed, type ProviderTaskClient, type ProviderTaskStatus } from './poll';
function fakeSleepAdvancing(clock: ReturnType<typeof fixedClock>) {
  return async (ms: number): Promise<void> => {
    clock.advance(ms);
  };
}
function stubClient(
  provider: ProviderTaskClient['provider'],
  behavior: {
    submit?: () => Promise<string>;
    statuses?: readonly ProviderTaskStatus[];
  },
): ProviderTaskClient {
  let statusIndex = 0;
  const statuses = behavior.statuses ?? [{ kind: 'succeeded', urls: ['https://out/default.png'] }];
  return {
    provider,
    submit: behavior.submit ?? (async () => `${provider}-task`),
    status: async () => {
      const status = statuses[Math.min(statusIndex, statuses.length - 1)];
      statusIndex += 1;
      return status;
    },
  };
}
function leg(client: ProviderTaskClient, isFallback = false): RouteLeg {
  return { client, model: 'model', input: {}, pollTimeoutMs: 60000, isFallback };
}
function chain(...clients: ProviderTaskClient[]): RouteLeg[] {
  return clients.map((client, index) => leg(client, index > 0));
}
function control(overrides: Partial<RenderControl> = {}): RenderControl & {
  submitted: ProviderTask[];
} {
  const submitted: ProviderTask[] = [];
  return {
    resume: null,
    onSubmitted: async (task) => {
      submitted.push(task);
    },
    submitted,
    ...overrides,
  };
}
function timingFor(clock: ReturnType<typeof fixedClock>) {
  return { clock, sleep: fakeSleepAdvancing(clock) };
}
describe('renderThroughChain: fresh render', () => {
  it('returns the primary output without touching the fallback', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('poyo', { statuses: [{ kind: 'succeeded', urls: ['https://out/1.png'] }] });
    const fallbackSubmit = vi.fn();
    const legs = chain(primary, stubClient('kie', { submit: fallbackSubmit }));
    const rc = control();
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result).toEqual({
      kind: 'output',
      url: 'https://out/1.png',
      task: { provider: 'poyo', taskId: 'poyo-task', isFallback: false },
    });
    expect(fallbackSubmit).not.toHaveBeenCalled();
    expect(rc.submitted).toHaveLength(1);
  });
  it('runs the fallback when the primary fails for good, calling onSubmitted for both', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('poyo', {
      statuses: [{ kind: 'failed', detail: 'poyo down', refusedByProvider: false }],
    });
    const fallback = stubClient('kie', { statuses: [{ kind: 'succeeded', urls: ['https://out/2.png'] }] });
    const legs = chain(primary, fallback);
    const rc = control();
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result.kind).toBe('output');
    expect(rc.submitted).toHaveLength(2);
    expect(rc.submitted[0]).toMatchObject({ provider: 'poyo', isFallback: false });
    expect(rc.submitted[1]).toMatchObject({ provider: 'kie', isFallback: true });
  });
  it('propagates a retryable AppError from the primary without running the fallback', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('poyo', {
      submit: async () => {
        throw new AppError('unavailable', 'x', 'down');
      },
    });
    const fallbackSubmit = vi.fn();
    const legs = chain(primary, stubClient('kie', { submit: fallbackSubmit }));
    const rc = control();
    const error = await renderThroughChain(legs, rc, timingFor(clock)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
    expect(fallbackSubmit).not.toHaveBeenCalled();
    expect(rc.submitted).toHaveLength(0);
  });
  it('propagates a primary poll timeout so the retry resumes the same task — the fallback is never billed', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('poyo', {
      statuses: [
        { kind: 'pending' },
        { kind: 'pending' },
        { kind: 'pending' },
        { kind: 'pending' },
        { kind: 'succeeded', urls: ['https://out/3.png'] },
      ],
    });
    const fallbackSubmit = vi.fn();
    const primaryLeg: RouteLeg = { ...leg(primary), pollTimeoutMs: 12000 };
    const legs = [primaryLeg, leg(stubClient('kie', { submit: fallbackSubmit }), true)];
    const rc = control();
    const error = await renderThroughChain(legs, rc, timingFor(clock)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('providers.poll.timeout');
    expect(fallbackSubmit).not.toHaveBeenCalled();
    expect(rc.submitted).toHaveLength(1);
    const resumed = control({ resume: rc.submitted[0]! });
    const result = await renderThroughChain(legs, resumed, timingFor(clock));
    expect(result).toEqual({ kind: 'output', url: 'https://out/3.png', task: rc.submitted[0] });
    expect(fallbackSubmit).not.toHaveBeenCalled();
  });
  it('propagates a retryable AppError from the primary when no fallback is configured', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('kie', {
      submit: async () => {
        throw new AppError('rate_limited', 'x', 'slow down');
      },
    });
    const legs = [leg(primary)];
    const error = await renderThroughChain(legs, control(), timingFor(clock)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('rate_limited');
  });
  it('returns a final failed result when no fallback is configured and the primary fails for good', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('kie', {
      submit: async () => {
        throw new ProviderSubmitFailed('bad request');
      },
    });
    const legs = [leg(primary)];
    const result = await renderThroughChain(legs, control(), timingFor(clock));
    expect(result).toEqual({ kind: 'failed', detail: 'bad request', task: null });
  });
  it('returns a refused result when the primary reports a provider refusal and no fallback is configured', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('kie', {
      statuses: [{ kind: 'failed', detail: 'blocked', refusedByProvider: true }],
    });
    const legs = [leg(primary)];
    const result = await renderThroughChain(legs, control(), timingFor(clock));
    expect(result.kind).toBe('refused');
  });
  it('records the fallback flag the leg carries when a fallback is the first leg to run', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const fallback = stubClient('kie', { statuses: [{ kind: 'succeeded', urls: ['https://out/4.png'] }] });
    const legs = [leg(fallback, true)];
    const rc = control();
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result).toEqual({
      kind: 'output',
      url: 'https://out/4.png',
      task: { provider: 'kie', taskId: 'kie-task', isFallback: true },
    });
    expect(rc.submitted).toHaveLength(1);
  });
  it('throws an internal AppError when no provider is configured', async () => {
    const legs: RouteLeg[] = [];
    const error = await renderThroughChain(legs, control()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('internal');
  });
  it('moves through every leg in order until one delivers', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const failed: ProviderTaskStatus = { kind: 'failed', detail: 'down', refusedByProvider: false };
    const legs = chain(
      stubClient('poyo', { statuses: [failed] }),
      stubClient('kie', { statuses: [failed] }),
      stubClient('replicate', { statuses: [{ kind: 'succeeded', urls: ['https://out/7.png'] }] }),
    );
    const rc = control();
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result).toMatchObject({
      kind: 'output',
      url: 'https://out/7.png',
      task: { provider: 'replicate', isFallback: true },
    });
    expect(rc.submitted.map((task) => task.provider)).toEqual(['poyo', 'kie', 'replicate']);
  });
  it('returns the last leg failure when every leg fails for good', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const legs = chain(
      stubClient('poyo', { statuses: [{ kind: 'failed', detail: 'first', refusedByProvider: false }] }),
      stubClient('kie', { statuses: [{ kind: 'failed', detail: 'last', refusedByProvider: false }] }),
    );
    const result = await renderThroughChain(legs, control(), timingFor(clock));
    expect(result).toMatchObject({ kind: 'failed', detail: 'last' });
  });
});
describe('renderThroughChain: resume', () => {
  it('resumes the primary by polling only, without a new submit', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const submit = vi.fn();
    const primary = stubClient('poyo', { submit, statuses: [{ kind: 'succeeded', urls: ['https://out/5.png'] }] });
    const legs = chain(primary, stubClient('kie', {}));
    const resume: ProviderTask = { provider: 'poyo', taskId: 'resumed-1', isFallback: false };
    const rc = control({ resume });
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result).toEqual({ kind: 'output', url: 'https://out/5.png', task: resume });
    expect(submit).not.toHaveBeenCalled();
    expect(rc.submitted).toHaveLength(0);
  });
  it('falls back after a resumed primary fails', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primary = stubClient('poyo', {
      statuses: [{ kind: 'failed', detail: 'still down', refusedByProvider: false }],
    });
    const fallback = stubClient('kie', { statuses: [{ kind: 'succeeded', urls: ['https://out/6.png'] }] });
    const legs = chain(primary, fallback);
    const resume: ProviderTask = { provider: 'poyo', taskId: 'resumed-2', isFallback: false };
    const rc = control({ resume });
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result.kind).toBe('output');
    expect(rc.submitted).toHaveLength(1);
    expect(rc.submitted[0]).toMatchObject({ provider: 'kie', isFallback: true });
  });
  it('resumes the fallback only: it never tries the primary again, even if it fails', async () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    const primarySubmit = vi.fn();
    const fallback = stubClient('kie', {
      statuses: [{ kind: 'failed', detail: 'fallback also failed', refusedByProvider: false }],
    });
    const legs = chain(stubClient('poyo', { submit: primarySubmit }), fallback);
    const resume: ProviderTask = { provider: 'kie', taskId: 'resumed-3', isFallback: true };
    const rc = control({ resume });
    const result = await renderThroughChain(legs, rc, timingFor(clock));
    expect(result).toEqual({ kind: 'failed', detail: 'fallback also failed', task: resume });
    expect(primarySubmit).not.toHaveBeenCalled();
    expect(rc.submitted).toHaveLength(0);
  });
  it('throws an internal AppError when the resumed task names a provider no longer configured', async () => {
    const legs = [leg(stubClient('poyo', {}))];
    const resume: ProviderTask = { provider: 'kie', taskId: 'orphaned', isFallback: true };
    const error = await renderThroughChain(legs, control({ resume })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('internal');
  });
});

it('stops routing when a provider declines the request', async () => {
  const clock = fixedClock('2026-01-01T00:00:00Z');
  const primary = stubClient('poyo', {
    statuses: [{ kind: 'failed', detail: 'declined', refusedByProvider: true }],
  });
  const submit = vi.fn();
  const result = await renderThroughChain(
    chain(primary, stubClient('kie', { submit })),
    control(),
    timingFor(clock),
  );
  expect(result.kind).toBe('refused');
  expect(submit).not.toHaveBeenCalled();
});
