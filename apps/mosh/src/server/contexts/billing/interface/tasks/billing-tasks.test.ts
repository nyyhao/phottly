import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { billingTasks, type BillingTaskUseCases } from './billing-tasks';
function harness(overrides: Partial<BillingTaskUseCases> = {}) {
  const calls: {
    name: string;
    args: unknown;
  }[] = [];
  const record =
    (name: string) =>
    async (args: unknown): Promise<unknown> => {
      calls.push({ name, args });
      return { subscriptionsScanned: 0, jobsEnqueued: 0 };
    };
  const useCases: BillingTaskUseCases = {
    scheduleDueGrants: record('scheduleDueGrants') as BillingTaskUseCases['scheduleDueGrants'],
    grantDueSubscriptionCredits: record(
      'grantDueSubscriptionCredits',
    ) as BillingTaskUseCases['grantDueSubscriptionCredits'],
    ...overrides,
  };
  const tasks = new Map(billingTasks(useCases).map((task) => [task.name, task]));
  const job: QueueJob = { attempt: 1, maxAttempts: 3, logger: recordingLogger(), schedule: async () => {} };
  const run = (name: string, payload: unknown) => (tasks.get(name) as RegisteredTask).run(payload, job);
  return { run, calls, tasks };
}
describe('billing tasks', () => {
  it('registers both tasks', () => {
    expect([...harness().tasks.keys()]).toEqual([
      'billing.schedule-due-grants',
      'billing.grant-subscription-credits',
    ]);
  });
  it('runs scheduleDueGrants for the empty payload the crontab sends', async () => {
    const { run, calls } = harness();
    await run('billing.schedule-due-grants', {});
    expect(calls).toEqual([{ name: 'scheduleDueGrants', args: undefined }]);
  });
  it('parses periodStart into a Date before calling grantDueSubscriptionCredits', async () => {
    const { run, calls } = harness();
    await run('billing.grant-subscription-credits', {
      subscriptionId: 'sub-1',
      periodStart: '2026-02-01T00:00:00.000Z',
    });
    expect(calls).toEqual([
      {
        name: 'grantDueSubscriptionCredits',
        args: { subscriptionId: 'sub-1', periodStart: new Date('2026-02-01T00:00:00.000Z') },
      },
    ]);
  });
  it('drops an invalid grant-subscription-credits payload rather than throw', async () => {
    const { run, calls } = harness();
    await run('billing.grant-subscription-credits', { subscriptionId: 'sub-1', periodStart: 'not-a-date' });
    expect(calls).toEqual([]);
  });
});
