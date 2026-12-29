import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import { AppError } from '@/server/kernel/domain/errors';
import { recordingLogger, type RecordedLog } from '@/server/kernel/testing/fakes';
import { generationTasks, leaseRetryDelayMs, type GenerationTaskUseCases } from './generation-tasks';
const runId = '0190a000-0000-7000-8000-0000000000a1';
function harness(overrides: Partial<GenerationTaskUseCases> = {}) {
  const calls: {
    name: string;
    args: unknown;
  }[] = [];
  const record =
    (name: string, result?: unknown) =>
    async (args: unknown): Promise<never> => {
      calls.push({ name, args });
      return result as never;
    };
  const recordNoArgs = (name: string, result?: unknown) => async (): Promise<never> => {
    calls.push({ name, args: undefined });
    return result as never;
  };
  const useCases: GenerationTaskUseCases = {
    executeRun: record('executeRun'),
    renderSlot: record('renderSlot', 'done'),
    finalizeRun: record('finalizeRun'),
    failRun: record('failRun'),
    cancelProviderTasks: record('cancelProviderTasks', []),
    sweepStuckRuns: recordNoArgs('sweepStuckRuns', { swept: 0 }),
    ...overrides,
  };
  const tasks = new Map(generationTasks(useCases).map((task) => [task.name, task]));
  const scheduled: {
    task: string;
    payload: unknown;
    options: {
      runAt: Date;
      jobKey: string;
      maxAttempts: number;
    };
  }[] = [];
  const logRecords: RecordedLog[] = [];
  const job = (attempt: number, maxAttempts: number): QueueJob => ({
    attempt,
    maxAttempts,
    logger: recordingLogger(logRecords),
    schedule: async (task, payload, options) => {
      scheduled.push({ task, payload, options });
    },
  });
  const run = (name: string, payload: unknown, attempt = 1, maxAttempts = 3) =>
    (tasks.get(name) as RegisteredTask).run(payload, job(attempt, maxAttempts));
  return { run, calls, scheduled, logRecords, tasks };
}
describe('generation tasks', () => {
  it('registers every generation task', () => {
    expect([...harness().tasks.keys()]).toEqual([
      'generation.execute-run',
      'generation.render-slot',
      'generation.finalize-run',
      'generation.cancel-provider-tasks',
      'generation.sweep-stuck-runs',
    ]);
  });
  it('runs the use case for a valid payload and drops an invalid one', async () => {
    const { run, calls } = harness();
    await run('generation.execute-run', { runId });
    await run('generation.execute-run', { runId: 'nope' });
    expect(calls).toEqual([{ name: 'executeRun', args: { runId } }]);
  });
  it('throws a retryable error back to the queue before the last attempt', async () => {
    const { run, calls } = harness({
      executeRun: async () => {
        throw new AppError('unavailable', 'provider.down', 'later');
      },
    });
    await expect(run('generation.execute-run', { runId }, 1, 3)).rejects.toMatchObject({ kind: 'unavailable' });
    expect(calls).toEqual([]);
  });
  it('fails the run on the last attempt', async () => {
    const { run, calls } = harness({
      executeRun: async () => {
        throw new Error('connection reset');
      },
    });
    await run('generation.execute-run', { runId }, 3, 3);
    expect(calls).toEqual([{ name: 'failRun', args: { runId, failureCode: 'planning_failed' } }]);
  });
  it('ends at once on a deliberate refusal', async () => {
    const { run, calls } = harness({
      renderSlot: async () => {
        throw new AppError('internal', 'generation.run_not_executable', 'no');
      },
    });
    await run('generation.render-slot', { runId, slotIndex: 2 }, 1, 4);
    expect(calls).toEqual([{ name: 'failRun', args: { runId, slotIndex: 2, failureCode: 'internal' } }]);
  });
  it('fails only the slot when its render gives up', async () => {
    const { run, calls } = harness({
      renderSlot: async () => {
        throw new AppError('rate_limited', 'provider.busy', 'later');
      },
    });
    await run('generation.render-slot', { runId, slotIndex: 1 }, 4, 4);
    expect(calls).toEqual([{ name: 'failRun', args: { runId, slotIndex: 1, failureCode: 'provider_error' } }]);
  });
  it('puts a deferred render back on the queue with its own key and attempt budget', async () => {
    const { run, scheduled } = harness({ renderSlot: async () => 'deferred' });
    const before = Date.now();
    await run('generation.render-slot', { runId, slotIndex: 0 });
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]).toMatchObject({
      task: 'generation.render-slot',
      payload: { runId, slotIndex: 0 },
      options: { jobKey: `run:${runId}:slot:0`, maxAttempts: 4 },
    });
    const delay = scheduled[0]!.options.runAt.getTime() - before;
    expect(delay).toBeGreaterThanOrEqual(5000);
    expect(delay).toBeLessThan(15100);
  });
  it('spreads lease retries between 5 and 15 seconds', () => {
    expect(leaseRetryDelayMs(() => 0)).toBe(5000);
    expect(leaseRetryDelayMs(() => 0.999)).toBe(14990);
  });
  it('runs cancelProviderTasks for a valid payload', async () => {
    const { run, calls } = harness();
    await run('generation.cancel-provider-tasks', { runId });
    expect(calls).toEqual([{ name: 'cancelProviderTasks', args: { runId } }]);
  });
  it('logs each provider task cancel that failed, without throwing', async () => {
    const { run, logRecords } = harness({
      cancelProviderTasks: async () => [
        { slotIndex: 0, provider: 'poyo', outcome: 'cancelled' },
        { slotIndex: 1, provider: 'kie', outcome: 'failed' },
      ],
    });
    await expect(run('generation.cancel-provider-tasks', { runId })).resolves.toBeUndefined();
    expect(logRecords).toEqual([
      { level: 'error', message: 'Provider task cancel failed', fields: { runId, slotIndex: 1, provider: 'kie' } },
    ]);
  });
  it('runs sweepStuckRuns for the empty payload the crontab sends', async () => {
    const { run, calls } = harness();
    await run('generation.sweep-stuck-runs', {});
    expect(calls).toEqual([{ name: 'sweepStuckRuns', args: undefined }]);
  });
});
