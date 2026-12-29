import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleChargeRefunded } from './handle-charge-refunded';
import {
  inMemoryCreditsLedgerPort,
  inMemoryPurchases,
  inMemoryRefunds,
  inMemorySubscriptions,
  recordingOpsNotifier,
} from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
import type { Purchase, StripeChargeRefunded } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<StripeChargeRefunded> = {}): StripeChargeRefunded {
  return {
    chargeId: 'ch_1',
    paymentIntentId: 'pi_1',
    customerId: 'cus_1',
    amountRefundedMinor: 1999,
    amountCapturedMinor: 1999,
    currency: 'usd',
    refundId: 're_1',
    ...overrides,
  };
}
function fakePurchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 'purchase-1',
    userId: owner,
    provider: 'stripe',
    providerPaymentId: 'pi_1',
    packId: 'credits-5000',
    credits: 5000,
    amountMinor: BigInt(1999),
    currency: 'USD',
    taxIncluded: null,
    status: 'completed',
    purchasedAt: new Date('2026-09-01T00:00:00Z'),
    grantEntryId: 'entry-0' as LedgerEntryId,
    ...overrides,
  };
}
function setup() {
  const purchases = inMemoryPurchases();
  const subscriptions = inMemorySubscriptions();
  const refunds = inMemoryRefunds();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleChargeRefunded({
    uow: immediateUnitOfWork(),
    purchases,
    subscriptions,
    refunds,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, purchases, subscriptions, refunds, credits, ops };
}
describe('handleChargeRefunded (Stripe)', () => {
  it('a full refund of a pack purchase claws back every credit', async () => {
    const { handle, purchases, credits, refunds, ops } = setup();
    credits.balances.set(owner, 5000);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({
      userId: owner,
      provider: 'stripe',
      kind: 'refund',
      creditsRequested: 5000,
      creditsClawedBack: 5000,
    });
    expect(ops.events).toEqual([
      { kind: 'refund', userId: owner, creditsClawedBack: 5000, creditsRequested: 5000, isDispute: false },
    ]);
  });
  it('a partial refund prorates the claw-back', async () => {
    const { handle, purchases, credits } = setup();
    credits.balances.set(owner, 5000);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload({ amountRefundedMinor: 1000, amountCapturedMinor: 2000 }));
    expect(credits.balances.get(owner)).toBe(5000 - 2500);
  });
  it('clamps to what is available when credits were already spent', async () => {
    const { handle, purchases, credits, refunds } = setup();
    credits.balances.set(owner, 100);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({ creditsRequested: 5000, creditsClawedBack: 100 });
  });
  it('is idempotent: redelivering the same refund event claws back nothing twice', async () => {
    const { handle, purchases, credits } = setup();
    credits.balances.set(owner, 5000);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
  });
  it('a subscription refund is resolved through the customer’s current subscription when no purchase matches', async () => {
    const { handle, subscriptions, credits, refunds } = setup();
    credits.balances.set(owner, 30000);
    const saved = await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { providerCustomerId: 'cus_1' }),
    );
    await handle(payload({ paymentIntentId: null }));
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({
      subscriptionId: saved.id,
      purchaseId: null,
      reason: 'Stripe subscription refund',
    });
  });
  it('is a no-op when the charge cannot be traced to a purchase or a subscription', async () => {
    const { handle, refunds, credits } = setup();
    await handle(payload({ paymentIntentId: null, customerId: null }));
    expect(refunds.all()).toEqual([]);
    expect(credits.balances.size).toBe(0);
  });
});
