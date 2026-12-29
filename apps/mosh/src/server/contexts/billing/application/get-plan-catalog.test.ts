import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { PLAN_TIERS } from '../domain/models/plan-catalog';
import { makeGetPlanCatalog } from './get-plan-catalog';
import { fakeIdentity, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('getPlanCatalog', () => {
  it('lists every plan tier', async () => {
    const getPlanCatalog = makeGetPlanCatalog({
      subscriptions: inMemorySubscriptions(),
      identity: fakeIdentity(new Map([[owner, new Date('2000-01-01T00:00:00Z')]])),
      clock,
    });
    const result = await getPlanCatalog(ownerActor);
    expect(result.plans.map((plan) => plan.tier)).toEqual([...PLAN_TIERS]);
  });
  it('a brand-new account with no subscription is winback-eligible', async () => {
    const getPlanCatalog = makeGetPlanCatalog({
      subscriptions: inMemorySubscriptions(),
      identity: fakeIdentity(new Map([[owner, new Date('2026-09-16T00:00:00Z')]])),
      clock,
    });
    await expect(getPlanCatalog(ownerActor)).resolves.toMatchObject({ winback: { discountPercent: 25 } });
  });
  it('an account outside the 24h window is not winback-eligible', async () => {
    const getPlanCatalog = makeGetPlanCatalog({
      subscriptions: inMemorySubscriptions(),
      identity: fakeIdentity(new Map([[owner, new Date('2000-01-01T00:00:00Z')]])),
      clock,
    });
    await expect(getPlanCatalog(ownerActor)).resolves.toMatchObject({ winback: null });
  });
  it('an account with an active subscription is not winback-eligible', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner));
    const getPlanCatalog = makeGetPlanCatalog({
      subscriptions,
      identity: fakeIdentity(new Map([[owner, new Date('2026-09-16T00:00:00Z')]])),
      clock,
    });
    await expect(getPlanCatalog(ownerActor)).resolves.toMatchObject({ winback: null });
  });
  it('refuses a system actor', async () => {
    const getPlanCatalog = makeGetPlanCatalog({
      subscriptions: inMemorySubscriptions(),
      identity: fakeIdentity(),
      clock,
    });
    await expect(getPlanCatalog({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'billing.actor_not_user',
    });
  });
});
