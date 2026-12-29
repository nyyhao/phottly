import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleSubscriptionUpdated } from './handle-subscription-updated';
import { inMemoryCreditsLedgerPort, inMemorySubscriptions, recordingOpsNotifier } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
import type { StripeSubscriptionSnapshot } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<StripeSubscriptionSnapshot> = {}): StripeSubscriptionSnapshot {
  return {
    subscriptionId: 'sub_stripe_1',
    customerId: 'cus_1',
    status: 'active',
    currentPeriodStart: new Date('2026-09-01T00:00:00Z'),
    currentPeriodEnd: new Date('2026-10-01T00:00:00Z'),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    priceId: 'price_atelier_monthly',
    environment: 'production',
    metadata: { userId: owner, productType: 'subscription', planTier: 'atelier', billingCycle: 'monthly' },
    ...overrides,
  };
}
function setup() {
  const subscriptions = inMemorySubscriptions();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleSubscriptionUpdated({
    uow: immediateUnitOfWork(),
    subscriptions,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, subscriptions, credits, ops };
}
describe('handleSubscriptionUpdated (Stripe: created and updated)', () => {
  it('creates the row and grants the first period’s credits', async () => {
    const { handle, subscriptions, credits, ops } = setup();
    await handle(payload());
    const [saved] = subscriptions.all();
    expect(saved).toMatchObject({
      userId: owner,
      provider: 'stripe',
      planTier: 'atelier',
      billingCycle: 'monthly',
      status: 'active',
    });
    expect(credits.balances.get(owner)).toBe(30000);
    expect(ops.events).toEqual([
      { kind: 'subscription_started', userId: owner, planTier: 'atelier', provider: 'stripe', isRenewal: false },
    ]);
  });
  it('is idempotent: redelivering the same event does not double-grant', async () => {
    const { handle, credits, subscriptions } = setup();
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(30000);
    expect(subscriptions.all()).toHaveLength(1);
  });
  it('updating an existing row does not re-grant a period already granted', async () => {
    const { handle, credits } = setup();
    await handle(payload());
    await handle(payload({ cancelAtPeriodEnd: true }));
    expect(credits.balances.get(owner)).toBe(30000);
  });
  it('ignores an event with no plan metadata (not one of ours)', async () => {
    const { handle, subscriptions } = setup();
    await handle(payload({ metadata: {} }));
    expect(subscriptions.all()).toEqual([]);
  });
  it('does not grant for a status that is not active or trialing', async () => {
    const { handle, credits, subscriptions } = setup();
    await handle(payload({ status: 'past_due' }));
    expect(credits.balances.size).toBe(0);
    expect(subscriptions.all()[0]).toMatchObject({ status: 'past_due' });
  });
  it('does not double-grant when the account already has an active subscription from another provider', async () => {
    const { handle, subscriptions, credits } = setup();
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { provider: 'revenuecat', providerSubscriptionId: 'rc_1' }),
    );
    await handle(payload());
    expect(credits.balances.size).toBe(0);
  });
  it('notifies a churn event when cancel_at_period_end is set', async () => {
    const { handle, ops } = setup();
    await handle(payload({ cancelAtPeriodEnd: true }));
    expect(ops.events).toContainEqual({
      kind: 'subscription_changed',
      userId: owner,
      status: 'active',
      cancelAtPeriodEnd: true,
    });
  });
});
