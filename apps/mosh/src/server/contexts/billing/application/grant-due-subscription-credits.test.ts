import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeGrantDueSubscriptionCredits } from './grant-due-subscription-credits';
import { inMemoryCreditsLedgerPort, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('grantDueSubscriptionCredits', () => {
  it('grants the period and returns the new balance', async () => {
    const subscriptions = inMemorySubscriptions();
    const saved = await subscriptions.insert({} as never, buildSubscription(owner));
    const credits = inMemoryCreditsLedgerPort();
    const grant = makeGrantDueSubscriptionCredits({ uow: immediateUnitOfWork(), subscriptions, credits, clock });
    const result = await grant({ subscriptionId: saved.id, periodStart: new Date('2026-09-01T00:00:00Z') });
    expect(result).toMatchObject({ granted: true, balance: 30000 });
    expect(credits.balances.get(owner)).toBe(30000);
  });
  it('is idempotent: granting the same period twice grants credits only once', async () => {
    const subscriptions = inMemorySubscriptions();
    const saved = await subscriptions.insert({} as never, buildSubscription(owner));
    const credits = inMemoryCreditsLedgerPort();
    const grant = makeGrantDueSubscriptionCredits({ uow: immediateUnitOfWork(), subscriptions, credits, clock });
    await grant({ subscriptionId: saved.id, periodStart: new Date('2026-09-01T00:00:00Z') });
    await grant({ subscriptionId: saved.id, periodStart: new Date('2026-09-01T00:00:00Z') });
    expect(credits.balances.get(owner)).toBe(30000);
  });
  it('a period that is not due grants nothing', async () => {
    const subscriptions = inMemorySubscriptions();
    const saved = await subscriptions.insert({} as never, buildSubscription(owner));
    const credits = inMemoryCreditsLedgerPort();
    const grant = makeGrantDueSubscriptionCredits({ uow: immediateUnitOfWork(), subscriptions, credits, clock });
    const result = await grant({ subscriptionId: saved.id, periodStart: new Date('2026-10-01T00:00:00Z') });
    expect(result).toEqual({ granted: false });
    expect(credits.balances.has(owner)).toBe(false);
  });
  it('throws when the subscription does not exist', async () => {
    const grant = makeGrantDueSubscriptionCredits({
      uow: immediateUnitOfWork(),
      subscriptions: inMemorySubscriptions(),
      credits: inMemoryCreditsLedgerPort(),
      clock,
    });
    await expect(grant({ subscriptionId: 'missing', periodStart: new Date() })).rejects.toMatchObject({
      code: 'billing.subscription_not_found',
    });
  });
});
