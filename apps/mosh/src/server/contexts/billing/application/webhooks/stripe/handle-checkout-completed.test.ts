import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleCheckoutCompleted } from './handle-checkout-completed';
import { inMemoryCreditsLedgerPort, inMemoryPurchases, recordingOpsNotifier } from '../../testing/fakes';
import type { StripeCheckoutCompleted } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<StripeCheckoutCompleted> = {}): StripeCheckoutCompleted {
  return {
    sessionId: 'cs_test_1',
    paid: true,
    customerId: 'cus_1',
    subscriptionId: null,
    paymentIntentId: 'pi_test_1',
    amountTotalMinor: 1999,
    currency: 'usd',
    metadata: { userId: owner, productType: 'credits', packId: 'credits-5000' },
    ...overrides,
  };
}
function setup() {
  const purchases = inMemoryPurchases();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleCheckoutCompleted({
    uow: immediateUnitOfWork(),
    purchases,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, purchases, credits, ops };
}
describe('handleCheckoutCompleted (Stripe)', () => {
  it('grants the pack’s credits and records the purchase', async () => {
    const { handle, purchases, credits, ops } = setup();
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(5000);
    const [purchase] = purchases.all();
    expect(purchase).toMatchObject({
      userId: owner,
      provider: 'stripe',
      providerPaymentId: 'pi_test_1',
      packId: 'credits-5000',
      credits: 5000,
      amountMinor: BigInt(1999),
      currency: 'USD',
      status: 'completed',
    });
    expect(ops.events).toEqual([
      { kind: 'purchase', userId: owner, credits: 5000, priceUsd: 19.99, provider: 'stripe' },
    ]);
  });
  it.each([{ amountTotalMinor: 1 }, { amountTotalMinor: null }, { currency: 'eur' }, { currency: null }])(
    'does not deliver credits for mismatched checkout totals %o',
    async (overrides) => {
      const { handle, purchases, credits } = setup();
      await expect(handle(payload(overrides))).rejects.toThrow(/credit pack price/);
      expect(purchases.all()).toEqual([]);
      expect(credits.balances.size).toBe(0);
    },
  );
  it('ignores an unpaid session (async payment still pending)', async () => {
    const { handle, purchases, credits } = setup();
    await handle(payload({ paid: false }));
    expect(purchases.all()).toEqual([]);
    expect(credits.balances.size).toBe(0);
  });
  it('ignores a subscription checkout: that is fulfilled by the subscription events', async () => {
    const { handle, purchases, credits } = setup();
    await handle(
      payload({
        metadata: { userId: owner, productType: 'subscription', planTier: 'atelier', billingCycle: 'monthly' },
      }),
    );
    expect(purchases.all()).toEqual([]);
    expect(credits.balances.size).toBe(0);
  });
  it('ignores a session with no packId or an unknown packId', async () => {
    const { handle, purchases } = setup();
    await handle(payload({ metadata: { userId: owner, productType: 'credits' } }));
    await handle(payload({ metadata: { userId: owner, productType: 'credits', packId: 'credits-999999' } }));
    expect(purchases.all()).toEqual([]);
  });
  it('is idempotent: redelivering the same event grants nothing a second time', async () => {
    const { handle, purchases, credits } = setup();
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(5000);
    expect(purchases.all()).toHaveLength(1);
  });
  it('falls back to the session id when no payment intent id is present', async () => {
    const { handle, purchases } = setup();
    await handle(payload({ paymentIntentId: null }));
    expect(purchases.all()[0]).toMatchObject({ providerPaymentId: 'cs_test_1' });
  });
});
