import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeHandleSubscriptionDeleted } from './handle-subscription-deleted';
import { inMemorySubscriptions, recordingOpsNotifier } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
import type { StripeSubscriptionSnapshot } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(): StripeSubscriptionSnapshot {
  return {
    subscriptionId: 'sub_stripe_1',
    customerId: 'cus_1',
    status: 'canceled',
    currentPeriodStart: new Date('2026-09-01T00:00:00Z'),
    currentPeriodEnd: new Date('2026-10-01T00:00:00Z'),
    cancelAtPeriodEnd: false,
    canceledAt: new Date('2026-09-16T12:00:00Z'),
    priceId: 'price_atelier_monthly',
    environment: 'production',
    metadata: {},
  };
}
describe('handleSubscriptionDeleted (Stripe)', () => {
  it('marks the subscription canceled', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner, { providerSubscriptionId: 'sub_stripe_1' }));
    const ops = recordingOpsNotifier();
    const handle = makeHandleSubscriptionDeleted({ uow: immediateUnitOfWork(), subscriptions, ops, clock });
    await handle(payload());
    expect(subscriptions.all()[0]).toMatchObject({ status: 'canceled', cancelAtPeriodEnd: false });
    expect(ops.events).toEqual([
      { kind: 'subscription_changed', userId: owner, status: 'canceled', cancelAtPeriodEnd: false },
    ]);
  });
  it('is a no-op when the subscription was never recorded', async () => {
    const subscriptions = inMemorySubscriptions();
    const ops = recordingOpsNotifier();
    const handle = makeHandleSubscriptionDeleted({ uow: immediateUnitOfWork(), subscriptions, ops, clock });
    await handle(payload());
    expect(subscriptions.all()).toEqual([]);
    expect(ops.events).toEqual([]);
  });
});
