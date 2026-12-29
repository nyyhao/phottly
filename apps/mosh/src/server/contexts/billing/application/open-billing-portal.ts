import type { Actor } from '@/server/kernel/application/ports';
import { billingErrors } from './errors';
import type { StripeGateway, SubscriptionRepository } from './ports';
import { latestProviderCustomerId } from './shared/subscription-lookup';
export type OpenBillingPortalDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly stripe: StripeGateway;
};
export const makeOpenBillingPortal =
  (deps: OpenBillingPortalDeps) =>
  async (
    actor: Actor,
    returnUrl: string,
  ): Promise<{
    readonly url: string;
  }> => {
    if (actor.kind !== 'user') throw billingErrors.actorNotUser();
    const subscriptions = await deps.subscriptions.listByUserId(actor.userId);
    const customerId = latestProviderCustomerId(subscriptions, 'stripe');
    if (!customerId) throw billingErrors.noBillingAccount();
    return deps.stripe.createBillingPortalSession(customerId, returnUrl);
  };
