import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleRefund } from './handle-refund';
import {
  inMemoryCreditsLedgerPort,
  inMemoryRefunds,
  inMemorySubscriptions,
  recordingOpsNotifier,
} from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
import type { RevenueCatRefund } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<RevenueCatRefund> = {}): RevenueCatRefund {
  return {
    appUserId: owner,
    productId: 'studio_credits_6500',
    eventId: 'evt_refund_1',
    transactionId: 'txn_1',
    originalTransactionId: null,
    store: 'APP_STORE',
    environment: 'PRODUCTION',
    ...overrides,
  };
}
function setup() {
  const subscriptions = inMemorySubscriptions();
  const refunds = inMemoryRefunds();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleRefund({
    uow: immediateUnitOfWork(),
    subscriptions,
    refunds,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, subscriptions, refunds, credits, ops };
}
describe('handleRefund (RevenueCat REFUND)', () => {
  it('a pack refund claws back the whole pack, unprorated', async () => {
    const { handle, credits, refunds, ops } = setup();
    credits.balances.set(owner, 6500);
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({ kind: 'refund', creditsRequested: 6500, creditsClawedBack: 6500 });
    expect(ops.events).toEqual([
      { kind: 'refund', userId: owner, creditsClawedBack: 6500, creditsRequested: 6500, isDispute: false },
    ]);
  });
  it('a subscription refund claws back the full period and cancels the subscription', async () => {
    const { handle, subscriptions, credits, refunds } = setup();
    credits.balances.set(owner, 16000);
    const saved = await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { provider: 'revenuecat', providerSubscriptionId: 'orig_txn_1' }),
    );
    await handle(
      payload({ productId: 'studio_pro_monthly', originalTransactionId: 'orig_txn_1', transactionId: null }),
    );
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({ subscriptionId: saved.id, creditsRequested: 16000 });
    expect(subscriptions.all()[0]).toMatchObject({ status: 'canceled', cancelAtPeriodEnd: false });
  });
  it('is idempotent: redelivering the same refund event claws back nothing twice', async () => {
    const { handle, credits } = setup();
    credits.balances.set(owner, 6500);
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
  });
  it('ignores a non-uuid app_user_id', async () => {
    const { handle, refunds } = setup();
    await handle(payload({ appUserId: 'anon-device' }));
    expect(refunds.all()).toEqual([]);
  });
  it('is a no-op for an unknown product', async () => {
    const { handle, refunds } = setup();
    await handle(payload({ productId: 'unknown_product' }));
    expect(refunds.all()).toEqual([]);
  });
});
