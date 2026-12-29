import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeOpenBillingPortal } from './open-billing-portal';
import { fakeStripeGateway, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
describe('openBillingPortal', () => {
  it('opens the portal for the account’s Stripe customer', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner, { providerCustomerId: 'cus_123' }));
    const stripe = fakeStripeGateway();
    const openBillingPortal = makeOpenBillingPortal({ subscriptions, stripe });
    const result = await openBillingPortal(ownerActor, 'https://app.example/account');
    expect(result).toEqual({ url: 'https://billing.stripe.test/portal' });
    expect(stripe.portalSessions).toEqual([{ customerId: 'cus_123', returnUrl: 'https://app.example/account' }]);
  });
  it('refuses an account that never checked out through Stripe', async () => {
    const openBillingPortal = makeOpenBillingPortal({
      subscriptions: inMemorySubscriptions(),
      stripe: fakeStripeGateway(),
    });
    await expect(openBillingPortal(ownerActor, 'https://app.example/account')).rejects.toMatchObject({
      code: 'billing.no_billing_account',
    });
  });
  it('refuses a system actor', async () => {
    const openBillingPortal = makeOpenBillingPortal({
      subscriptions: inMemorySubscriptions(),
      stripe: fakeStripeGateway(),
    });
    await expect(
      openBillingPortal({ kind: 'system', name: 'worker' }, 'https://app.example/account'),
    ).rejects.toMatchObject({
      code: 'billing.actor_not_user',
    });
  });
});
