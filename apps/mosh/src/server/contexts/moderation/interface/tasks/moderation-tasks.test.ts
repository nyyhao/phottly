import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { moderationTasks, type ModerationTaskUseCases } from './moderation-tasks';
function harness(overrides: Partial<ModerationTaskUseCases> = {}) {
  const calls: string[] = [];
  const useCases: ModerationTaskUseCases = {
    purgeExpiredHolds: async () => {
      calls.push('purgeExpiredHolds');
      return { purgedEvidence: 0, liftedBlocks: 0 };
    },
    ...overrides,
  };
  const tasks = new Map(moderationTasks(useCases).map((task) => [task.name, task]));
  const job: QueueJob = { attempt: 1, maxAttempts: 3, logger: recordingLogger(), schedule: async () => {} };
  const run = (payload: unknown) =>
    (tasks.get('moderation.purge-expired-holds') as RegisteredTask).run(payload, job);
  return { run, calls, tasks };
}
describe('moderation tasks', () => {
  it('registers the purge-expired-holds task', () => {
    expect([...harness().tasks.keys()]).toEqual(['moderation.purge-expired-holds']);
  });
  it('runs purgeExpiredHolds for the empty payload the crontab sends', async () => {
    const { run, calls } = harness();
    await run({});
    expect(calls).toEqual(['purgeExpiredHolds']);
  });
  it('lets the use case’s error propagate, so the queue retries', async () => {
    const { run } = harness({
      purgeExpiredHolds: async () => {
        throw new Error('db blip');
      },
    });
    await expect(run({})).rejects.toThrow('db blip');
  });
});
