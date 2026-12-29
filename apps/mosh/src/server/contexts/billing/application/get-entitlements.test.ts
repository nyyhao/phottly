import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeGetEntitlements } from './get-entitlements';
import { inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('getEntitlements', () => {
  it('no subscription: nothing granted', async () => {
    const getEntitlements = makeGetEntitlements({ subscriptions: inMemorySubscriptions(), clock });
    await expect(getEntitlements(owner)).resolves.toEqual({
      hasActiveSubscription: false,
      planTier: null,
      modes: new Set(),
      allowances: new Set(),
    });
  });
  it('studio: every mode entitlement, no allowances', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { planTier: 'studio', monthlyCredits: 10000 }),
    );
    const getEntitlements = makeGetEntitlements({ subscriptions, clock });
    await expect(getEntitlements(owner)).resolves.toEqual({
      hasActiveSubscription: true,
      planTier: 'studio',
      modes: new Set(['video', 'ultrareal_modes', 'image_to_json']),
      allowances: new Set(),
    });
  });
  it('maison: video, ultrareal_modes, image_to_json, and the maison_regen allowance', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(
      {} as never,
      buildSubscription(owner, { planTier: 'maison', monthlyCredits: 140000 }),
    );
    const getEntitlements = makeGetEntitlements({ subscriptions, clock });
    await expect(getEntitlements(owner)).resolves.toEqual({
      hasActiveSubscription: true,
      planTier: 'maison',
      modes: new Set(['video', 'ultrareal_modes', 'image_to_json']),
      allowances: new Set(['maison_regen']),
    });
  });
  it('an expired subscription grants nothing', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner, { status: 'canceled' }));
    const getEntitlements = makeGetEntitlements({ subscriptions, clock });
    await expect(getEntitlements(owner)).resolves.toMatchObject({ hasActiveSubscription: false });
  });
});
