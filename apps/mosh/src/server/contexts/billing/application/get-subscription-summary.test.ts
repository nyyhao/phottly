import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeGetSubscriptionSummary } from './get-subscription-summary';
import { inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('getSubscriptionSummary', () => {
  it('no subscription', async () => {
    const getSummary = makeGetSubscriptionSummary({ subscriptions: inMemorySubscriptions(), clock });
    await expect(getSummary(ownerActor)).resolves.toEqual({ hasActiveSubscription: false });
  });
  it('an active subscription', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner));
    const getSummary = makeGetSubscriptionSummary({ subscriptions, clock });
    await expect(getSummary(ownerActor)).resolves.toMatchObject({
      hasActiveSubscription: true,
      planTier: 'atelier',
      billingCycle: 'monthly',
      monthlyCredits: 30000,
      provider: 'stripe',
    });
  });
  it('refuses another account without admin', async () => {
    const getSummary = makeGetSubscriptionSummary({ subscriptions: inMemorySubscriptions(), clock });
    await expect(getSummary(ownerActor, stranger)).rejects.toMatchObject({ code: 'billing.summary_forbidden' });
  });
  it('an admin may see another account', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(stranger));
    const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
    const getSummary = makeGetSubscriptionSummary({ subscriptions, clock });
    await expect(getSummary(admin, stranger)).resolves.toMatchObject({ hasActiveSubscription: true });
  });
  it('refuses a system actor', async () => {
    const getSummary = makeGetSubscriptionSummary({ subscriptions: inMemorySubscriptions(), clock });
    await expect(getSummary({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'billing.actor_not_user',
    });
  });
});
