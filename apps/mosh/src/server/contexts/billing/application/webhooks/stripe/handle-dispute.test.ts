import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleDispute } from './handle-dispute';
import {
  inMemoryCreditsLedgerPort,
  inMemoryPurchases,
  inMemoryRefunds,
  recordingOpsNotifier,
} from '../../testing/fakes';
import type { Purchase, StripeDisputeEvent } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<StripeDisputeEvent> = {}): StripeDisputeEvent {
  return {
    disputeId: 'dp_1',
    chargeId: 'ch_1',
    paymentIntentId: 'pi_1',
    amountMinor: 3999,
    currency: 'usd',
    ...overrides,
  };
}
function fakePurchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 'purchase-1',
    userId: owner,
    provider: 'stripe',
    providerPaymentId: 'pi_1',
    packId: 'credits-10000',
    credits: 10000,
    amountMinor: BigInt(3999),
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
  const refunds = inMemoryRefunds();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleDispute({
    uow: immediateUnitOfWork(),
    purchases,
    refunds,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, purchases, refunds, credits, ops };
}
describe('handleDispute (Stripe)', () => {
  it('claws back the full amount for the whole disputed charge', async () => {
    const { handle, purchases, credits, refunds, ops } = setup();
    credits.balances.set(owner, 10000);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
    expect(refunds.all()[0]).toMatchObject({
      kind: 'dispute',
      providerRefundId: 'dispute:dp_1',
      creditsRequested: 10000,
    });
    expect(ops.events).toEqual([
      { kind: 'refund', userId: owner, creditsClawedBack: 10000, creditsRequested: 10000, isDispute: true },
    ]);
  });
  it('is idempotent: redelivering funds_withdrawn after created claws back nothing twice', async () => {
    const { handle, credits, purchases } = setup();
    credits.balances.set(owner, 10000);
    await purchases.insert({} as never, fakePurchase());
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(0);
  });
  it('is a no-op when the disputed charge matches no purchase (a subscription dispute — see the port doc comment)', async () => {
    const { handle, refunds } = setup();
    await handle(payload({ paymentIntentId: null }));
    expect(refunds.all()).toEqual([]);
  });
});
