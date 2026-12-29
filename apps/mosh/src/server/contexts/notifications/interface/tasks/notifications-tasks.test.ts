import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { notificationsTasks, type NotificationsTaskUseCases } from './notifications-tasks';
const userId = '0190a000-0000-7000-8000-0000000000a1' as UserId;
const runId = '0190a000-0000-7000-8000-0000000000b1' as RunId;
function harness(overrides: Partial<NotificationsTaskUseCases> = {}) {
  const calls: {
    name: string;
    args: unknown;
  }[] = [];
  const record =
    (name: string) =>
    async (args: unknown): Promise<void> => {
      calls.push({ name, args });
    };
  const useCases: NotificationsTaskUseCases = {
    sendPush: record('sendPush'),
    sendOpsEvent: record('sendOpsEvent'),
    ...overrides,
  };
  const tasks = new Map(notificationsTasks(useCases).map((task) => [task.name, task]));
  const job: QueueJob = {
    attempt: 1,
    maxAttempts: 3,
    logger: recordingLogger(),
    schedule: async () => {},
  };
  const run = (name: string, payload: unknown) => (tasks.get(name) as RegisteredTask).run(payload, job);
  return { run, calls, tasks };
}
describe('notifications tasks', () => {
  it('registers both tasks', () => {
    expect([...harness().tasks.keys()]).toEqual(['notifications.send-push', 'notifications.send-ops-event']);
  });
  it('runs sendPush for a valid payload', async () => {
    const { run, calls } = harness();
    await run('notifications.send-push', {
      notificationId: 'n-1',
      userId,
      event: { type: 'run_finished', runId, outcome: 'completed', firstAssetId: null },
    });
    expect(calls).toEqual([
      {
        name: 'sendPush',
        args: { userId, event: { type: 'run_finished', runId, outcome: 'completed', firstAssetId: null } },
      },
    ]);
  });
  it('drops an invalid sendPush payload without calling the use case', async () => {
    const { run, calls } = harness();
    await run('notifications.send-push', { notificationId: 'n-1', userId: 'not-a-uuid', event: { type: 'nope' } });
    expect(calls).toEqual([]);
  });
  it('runs sendOpsEvent for a valid payload', async () => {
    const { run, calls } = harness();
    const event = {
      type: 'upload_block',
      userId,
      category: 'restricted-subject',
      severity: 'critical',
      reason: 'blocked',
    };
    await run('notifications.send-ops-event', { notificationId: 'n-2', event });
    expect(calls).toEqual([{ name: 'sendOpsEvent', args: event }]);
  });
  it('runs sendOpsEvent for a moderation_report payload (the event moderation.OpsNotifier sends)', async () => {
    const { run, calls } = harness();
    const event = { type: 'moderation_report', reportId: 'report-1', reporterUserId: userId, reason: 'reported' };
    await run('notifications.send-ops-event', { notificationId: 'n-3', event });
    expect(calls).toEqual([{ name: 'sendOpsEvent', args: event }]);
  });
});
