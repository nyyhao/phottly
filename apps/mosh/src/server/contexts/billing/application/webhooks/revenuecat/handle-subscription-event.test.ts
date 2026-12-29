import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleSubscriptionEvent } from './handle-subscription-event';
import { inMemoryCreditsLedgerPort, inMemorySubscriptions, recordingOpsNotifier } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
import type { RevenueCatSubscriptionEvent } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<RevenueCatSubscriptionEvent> = {}): RevenueCatSubscriptionEvent {
  return {
    appUserId: owner,
    productId: 'studio_pro_monthly',
    transactionId: 'txn_1',
    originalTransactionId: 'orig_txn_1',
    purchasedAt: new Date('2026-09-01T00:00:00Z'),
    expirationAt: new Date('2026-10-01T00:00:00Z'),
    cancelReason: null,
    store: 'APP_STORE',
    environment: 'PRODUCTION',
    ...overrides,
  };
}
function setup() {
  const subscriptions = inMemorySubscriptions();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleSubscriptionEvent({
    uow: immediateUnitOfWork(),
    subscriptions,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, subscriptions, credits, ops };
}
describe('handleSubscriptionEvent (RevenueCat)', () => {
  it('INITIAL_PURCHASE creates the row and grants credits', async () => {
    const { handle, subscriptions, credits, ops } = setup();
    await handle('INITIAL_PURCHASE', payload());
    expect(subscriptions.all()[0]).toMatchObject({
      provider: 'revenuecat',
      providerSubscriptionId: 'orig_txn_1',
      planTier: 'atelier',
      billingCycle: 'monthly',
      monthlyCredits: 16000,
      status: 'active',
      store: 'app_store',
    });
    expect(credits.balances.get(owner)).toBe(16000);
    expect(ops.events).toEqual([
      {
        kind: 'subscription_started',
        userId: owner,
        planTier: 'atelier',
        provider: 'revenuecat',
        isRenewal: false,
      },
    ]);
  });
  it('RENEWAL grants and is flagged as a renewal', async () => {
    const { handle, ops } = setup();
    await handle('RENEWAL', payload());
    expect(ops.events).toContainEqual(expect.objectContaining({ kind: 'subscription_started', isRenewal: true }));
  });
  it('BILLING_ISSUE moves the subscription to past_due and notifies a billing issue', async () => {
    const { handle, subscriptions, credits, ops } = setup();
    await handle('BILLING_ISSUE', payload());
    expect(subscriptions.all()[0]).toMatchObject({ status: 'past_due' });
    expect(credits.balances.size).toBe(0);
    expect(ops.events).toEqual([{ kind: 'billing_issue', userId: owner, provider: 'revenuecat' }]);
  });
  it('EXPIRATION cancels the subscription', async () => {
    const { handle, subscriptions, ops } = setup();
    await handle('EXPIRATION', payload());
    expect(subscriptions.all()[0]).toMatchObject({ status: 'canceled' });
    expect(ops.events).toEqual([
      { kind: 'subscription_changed', userId: owner, status: 'canceled', cancelAtPeriodEnd: false },
    ]);
  });
  it('CANCELLATION keeps status active but sets cancel_at_period_end', async () => {
    const { handle, subscriptions, ops } = setup();
    await handle('CANCELLATION', payload());
    expect(subscriptions.all()[0]).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
    expect(ops.events).toContainEqual({
      kind: 'subscription_changed',
      userId: owner,
      status: 'active',
      cancelAtPeriodEnd: true,
    });
  });
  it('is idempotent: redelivering the same event does not double-grant', async () => {
    const { handle, credits } = setup();
    await handle('INITIAL_PURCHASE', payload());
    await handle('INITIAL_PURCHASE', payload());
    expect(credits.balances.get(owner)).toBe(16000);
  });
  it('ignores a non-uuid app_user_id', async () => {
    const { handle, subscriptions } = setup();
    await handle('INITIAL_PURCHASE', payload({ appUserId: 'anon-device' }));
    expect(subscriptions.all()).toEqual([]);
  });
  it('ignores an unknown product', async () => {
    const { handle, subscriptions } = setup();
    await handle('INITIAL_PURCHASE', payload({ productId: 'unknown_product' }));
    expect(subscriptions.all()).toEqual([]);
  });
  it('does not double-grant when the account already has an active subscription from another provider', async () => {
    const { handle, subscriptions, credits } = setup();
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { provider: 'stripe', providerSubscriptionId: 'stripe_1' }),
    );
    await handle('INITIAL_PURCHASE', payload());
    expect(credits.balances.size).toBe(0);
  });
});
