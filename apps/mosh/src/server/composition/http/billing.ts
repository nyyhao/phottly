import { createBillingRoutes, type BillingRouteUseCases } from '@/server/contexts/billing/interface/http/routes';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { getApp } from '../app';
import { defineRoute } from '../http';
function absoluteUrl(origin: string, path: string): string {
  return new URL(path, origin).toString();
}
function billingUseCases(): BillingRouteUseCases {
  const app = getApp();
  const origin = kernelConfig().APP_ORIGIN;
  return {
    ...app.billing,
    startCheckout: (actor, request, options) => {
      const successUrl = absoluteUrl(origin, request.successPath);
      const cancelUrl = absoluteUrl(origin, request.cancelPath);
      const idempotencyKey = options?.idempotencyKey;
      return request.kind === 'credit_pack'
        ? app.billing.startCheckout(actor, {
            kind: 'credit_pack',
            packId: request.packId,
            successUrl,
            cancelUrl,
            idempotencyKey,
          })
        : app.billing.startCheckout(actor, {
            kind: 'subscription',
            planTier: request.planTier,
            billingCycle: request.billingCycle,
            offer: request.offer,
            successUrl,
            cancelUrl,
            idempotencyKey,
          });
    },
    openBillingPortal: (actor, returnPath) =>
      app.billing.openBillingPortal(actor, absoluteUrl(origin, returnPath)),
  };
}
export const {
  getPlanCatalog,
  listCreditPacks,
  getSubscriptionSummary,
  startCheckout,
  openBillingPortal,
  grantCompSubscription,
  handleStripeWebhook,
  handleRevenueCatWebhook,
} = createBillingRoutes(defineRoute, billingUseCases);
