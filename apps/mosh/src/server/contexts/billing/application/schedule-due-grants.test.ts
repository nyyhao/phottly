import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue } from '@/server/kernel/testing/fakes';
import { makeScheduleDueGrants } from './schedule-due-grants';
import { BILLING_TASKS } from './tasks';
import { inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('scheduleDueGrants', () => {
  it('enqueues one grant job per due period, for every active subscription', async () => {
    const subscriptions = inMemorySubscriptions();
    const saved = await subscriptions.insert({} as never, buildSubscription(owner));
    const queue = recordingJobQueue();
    const scheduleDueGrants = makeScheduleDueGrants({ uow: immediateUnitOfWork(), subscriptions, queue, clock });
    const result = await scheduleDueGrants();
    expect(result).toEqual({ subscriptionsScanned: 1, jobsEnqueued: 1 });
    expect(queue.jobs).toEqual([
      {
        task: BILLING_TASKS.grantSubscriptionCredits.name,
        payload: { subscriptionId: saved.id, periodStart: '2026-09-01T00:00:00.000Z' },
        options: expect.objectContaining({ jobKey: `grant:${saved.id}:2026-09-01T00:00:00.000Z` }),
      },
    ]);
  });
  it('enqueues nothing for an inactive subscription', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner, { status: 'canceled' }));
    const queue = recordingJobQueue();
    const scheduleDueGrants = makeScheduleDueGrants({ uow: immediateUnitOfWork(), subscriptions, queue, clock });
    await expect(scheduleDueGrants()).resolves.toEqual({ subscriptionsScanned: 0, jobsEnqueued: 0 });
  });
  it('a yearly plan mid-year enqueues one job per elapsed month', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, {
        billingCycle: 'yearly',
        currentPeriodStart: new Date('2026-01-01T00:00:00Z'),
        currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
      }),
    );
    const queue = recordingJobQueue();
    const scheduleDueGrants = makeScheduleDueGrants({
      uow: immediateUnitOfWork(),
      subscriptions,
      queue,
      clock: fixedClock('2026-06-15T00:00:00Z'),
    });
    const result = await scheduleDueGrants();
    expect(result).toEqual({ subscriptionsScanned: 1, jobsEnqueued: 6 });
  });
});
