import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeHandleInvoicePaid } from './handle-invoice-paid';
import { inMemoryCreditsLedgerPort, inMemorySubscriptions, recordingOpsNotifier } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
function setup(clock = fixedClock('2026-09-16T12:00:00Z')) {
  const subscriptions = inMemorySubscriptions();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleInvoicePaid({ uow: immediateUnitOfWork(), subscriptions, credits, ops, clock });
  return { handle, subscriptions, credits, ops };
}
describe('handleInvoicePaid (Stripe)', () => {
  it('grants the current period’s credits for a renewal invoice', async () => {
    const { handle, subscriptions, credits, ops } = setup();
    const saved = await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { providerSubscriptionId: 'sub_1' }),
    );
    await handle({ invoiceId: 'in_1', subscriptionId: saved.providerSubscriptionId });
    expect(credits.balances.get(owner)).toBe(30000);
    expect(ops.events).toEqual([
      { kind: 'subscription_started', userId: owner, planTier: 'atelier', provider: 'stripe', isRenewal: true },
    ]);
  });
  it('is idempotent with the subscription-created grant for the same period', async () => {
    const { handle, subscriptions, credits } = setup();
    const saved = await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { providerSubscriptionId: 'sub_1' }),
    );
    await handle({ invoiceId: 'in_1', subscriptionId: saved.providerSubscriptionId });
    await handle({ invoiceId: 'in_2', subscriptionId: saved.providerSubscriptionId });
    expect(credits.balances.get(owner)).toBe(30000);
  });
  it('ignores a one-time invoice (no subscription id)', async () => {
    const { handle, credits } = setup();
    await handle({ invoiceId: 'in_1', subscriptionId: null });
    expect(credits.balances.size).toBe(0);
  });
  it('is a no-op when the subscription is not yet recorded (subscription.created has not landed)', async () => {
    const { handle, credits } = setup();
    await handle({ invoiceId: 'in_1', subscriptionId: 'sub_unknown' });
    expect(credits.balances.size).toBe(0);
  });
  it('grants nothing when the account already has an active subscription from another provider', async () => {
    const { handle, subscriptions, credits } = setup();
    const saved = await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { providerSubscriptionId: 'sub_1' }),
    );
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { provider: 'revenuecat', providerSubscriptionId: 'rc_1' }),
    );
    await handle({ invoiceId: 'in_1', subscriptionId: saved.providerSubscriptionId });
    expect(credits.balances.size).toBe(0);
  });
});
