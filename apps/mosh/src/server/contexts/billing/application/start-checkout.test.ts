import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeStartCheckout } from './start-checkout';
import { fakeIdentity, fakeStripeGateway, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
const urls = { successUrl: 'https://app.example/success', cancelUrl: 'https://app.example/cancel' };
function setup(accountCreatedAt = new Date('2000-01-01T00:00:00Z')) {
  const subscriptions = inMemorySubscriptions();
  const stripe = fakeStripeGateway();
  const identity = fakeIdentity(new Map([[owner, accountCreatedAt]]));
  const startCheckout = makeStartCheckout({ subscriptions, stripe, identity, clock });
  return { startCheckout, subscriptions, stripe, identity };
}
describe('startCheckout', () => {
  it('a credit pack checkout sets our own metadata and returns the redirect url', async () => {
    const { startCheckout, stripe } = setup();
    const result = await startCheckout(ownerActor, { kind: 'credit_pack', packId: 'credits-5000', ...urls });
    expect(result).toEqual({ redirectUrl: 'https://checkout.stripe.test/session' });
    expect(stripe.checkoutSessions).toEqual([
      expect.objectContaining({
        mode: 'credit_pack',
        packId: 'credits-5000',
        credits: 5000,
        priceUsd: 19.99,
        metadata: { userId: owner, productType: 'credits', packId: 'credits-5000' },
      }),
    ]);
  });
  it('refuses an unknown pack id', async () => {
    const { startCheckout } = setup();
    await expect(
      startCheckout(ownerActor, { kind: 'credit_pack', packId: 'credits-999999', ...urls } as never),
    ).rejects.toMatchObject({ code: 'billing.unknown_credit_pack' });
  });
  it('a subscription checkout sets plan tier and cycle metadata', async () => {
    const { startCheckout, stripe } = setup();
    const result = await startCheckout(ownerActor, {
      kind: 'subscription',
      planTier: 'atelier',
      billingCycle: 'monthly',
      ...urls,
    });
    expect(result).toEqual({ redirectUrl: 'https://checkout.stripe.test/session' });
    expect(stripe.checkoutSessions).toEqual([
      expect.objectContaining({
        mode: 'subscription',
        planTier: 'atelier',
        billingCycle: 'monthly',
        priceUsd: 49,
        couponId: null,
        metadata: { userId: owner, productType: 'subscription', planTier: 'atelier', billingCycle: 'monthly' },
      }),
    ]);
  });
  it('refuses a subscription checkout when one is already active', async () => {
    const { startCheckout, subscriptions } = setup();
    await subscriptions.insert({} as never, buildSubscription(owner));
    await expect(
      startCheckout(ownerActor, { kind: 'subscription', planTier: 'maison', billingCycle: 'monthly', ...urls }),
    ).rejects.toMatchObject({ code: 'billing.already_subscribed' });
  });
  it('a winback offer within the window with no prior subscription applies the coupon', async () => {
    const { startCheckout, stripe } = setup(new Date('2026-09-16T00:00:00Z'));
    const result = await startCheckout(ownerActor, {
      kind: 'subscription',
      planTier: 'atelier',
      billingCycle: 'monthly',
      offer: 'winback',
      ...urls,
    });
    expect(result).toEqual({ redirectUrl: 'https://checkout.stripe.test/session' });
    expect(stripe.checkoutSessions).toEqual([expect.objectContaining({ couponId: 'WINBACK25M' })]);
  });
  it('refuses a winback offer on a yearly plan', async () => {
    const { startCheckout } = setup(new Date('2026-09-16T00:00:00Z'));
    await expect(
      startCheckout(ownerActor, {
        kind: 'subscription',
        planTier: 'atelier',
        billingCycle: 'yearly',
        offer: 'winback',
        ...urls,
      }),
    ).rejects.toMatchObject({ code: 'billing.winback_ineligible' });
  });
  it('refuses a winback offer outside the 24h window', async () => {
    const { startCheckout } = setup(new Date('2000-01-01T00:00:00Z'));
    await expect(
      startCheckout(ownerActor, {
        kind: 'subscription',
        planTier: 'atelier',
        billingCycle: 'monthly',
        offer: 'winback',
        ...urls,
      }),
    ).rejects.toMatchObject({ code: 'billing.winback_ineligible' });
  });
  it('refuses a winback offer for an account that has ever held a live subscription', async () => {
    const { startCheckout, subscriptions } = setup(new Date('2026-09-16T00:00:00Z'));
    await subscriptions.insert({} as never, buildSubscription(owner, { status: 'past_due' }));
    await expect(
      startCheckout(ownerActor, {
        kind: 'subscription',
        planTier: 'atelier',
        billingCycle: 'monthly',
        offer: 'winback',
        ...urls,
      }),
    ).rejects.toMatchObject({ code: 'billing.winback_ineligible' });
  });
  it('refuses a system actor', async () => {
    const { startCheckout } = setup();
    await expect(
      startCheckout({ kind: 'system', name: 'worker' }, { kind: 'credit_pack', packId: 'credits-5000', ...urls }),
    ).rejects.toMatchObject({ code: 'billing.actor_not_user' });
  });
});
