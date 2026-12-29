import { z } from 'zod';
import { isoDateTime, relativePath } from './common';
const PLAN_TIERS = ['studio', 'atelier', 'maison'] as const;
export const planTierSchema = z.enum(PLAN_TIERS);
const BILLING_CYCLES = ['weekly', 'monthly', 'yearly'] as const;
export const billingCycleSchema = z.enum(BILLING_CYCLES);
const SUBSCRIPTION_STATUSES = ['active', 'past_due', 'canceled', 'unpaid', 'trialing', 'paused'] as const;
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
const PROVIDERS = ['stripe', 'revenuecat', 'manual'] as const;
export const providerSchema = z.enum(PROVIDERS);
const MODE_ENTITLEMENTS = ['ultrareal_modes', 'video', 'image_to_json'] as const;
export const modeEntitlementSchema = z.enum(MODE_ENTITLEMENTS);
const WEB_CREDIT_PACK_IDS = ['credits-1000', 'credits-5000', 'credits-10000', 'credits-15000'] as const;
export const webCreditPackIdSchema = z.enum(WEB_CREDIT_PACK_IDS);
export const planOfferingResponse = z.object({
  tier: planTierSchema,
  name: z.string(),
  monthlyCredits: z.number(),
  entitlements: z.array(modeEntitlementSchema),
  pricing: z.object({ monthly: z.number(), yearly: z.number() }),
});
export const planCatalogResponse = z.object({
  plans: z.array(planOfferingResponse),
  winback: z.object({ discountPercent: z.number() }).nullable(),
});
export type PlanCatalogResponse = z.infer<typeof planCatalogResponse>;
export const creditPackResponse = z.object({
  id: webCreditPackIdSchema,
  name: z.string(),
  credits: z.number(),
  priceUsd: z.number(),
});
export const creditPacksResponse = z.array(creditPackResponse);
export type CreditPacksResponse = z.infer<typeof creditPacksResponse>;
export const subscriptionSummaryResponse = z.discriminatedUnion('hasActiveSubscription', [
  z.object({ hasActiveSubscription: z.literal(false) }),
  z.object({
    hasActiveSubscription: z.literal(true),
    planTier: planTierSchema,
    billingCycle: billingCycleSchema,
    monthlyCredits: z.number(),
    status: subscriptionStatusSchema,
    currentPeriodEnd: isoDateTime,
    cancelAtPeriodEnd: z.boolean(),
    provider: providerSchema,
  }),
]);
export type SubscriptionSummaryResponse = z.infer<typeof subscriptionSummaryResponse>;
export const subscriptionSummaryQuery = z.object({ userId: z.uuid().optional() });
export type SubscriptionSummaryQuery = z.infer<typeof subscriptionSummaryQuery>;
export const startCheckoutRequest = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('credit_pack'),
    packId: webCreditPackIdSchema,
    successPath: relativePath,
    cancelPath: relativePath,
  }),
  z.object({
    kind: z.literal('subscription'),
    planTier: planTierSchema,
    billingCycle: z.enum(['monthly', 'yearly']),
    offer: z.literal('winback').optional(),
    successPath: relativePath,
    cancelPath: relativePath,
  }),
]);
export type StartCheckoutRequest = z.infer<typeof startCheckoutRequest>;
export const checkoutSessionResponse = z.object({ redirectUrl: z.url() });
export type CheckoutSessionResponse = z.infer<typeof checkoutSessionResponse>;
export const openPortalRequest = z.object({ returnPath: relativePath });
export type OpenPortalRequest = z.infer<typeof openPortalRequest>;
export const portalSessionResponse = z.object({ url: z.url() });
export type PortalSessionResponse = z.infer<typeof portalSessionResponse>;
export const grantCompSubscriptionRequest = z.object({
  planTier: planTierSchema,
  billingCycle: z.enum(['monthly', 'yearly']),
  periodStart: isoDateTime.optional(),
  periodEnd: isoDateTime,
});
export type GrantCompSubscriptionRequest = z.infer<typeof grantCompSubscriptionRequest>;
export const compSubscriptionResponse = z.object({
  subscriptionId: z.uuid(),
  planTier: planTierSchema,
  billingCycle: billingCycleSchema,
  status: subscriptionStatusSchema,
  currentPeriodStart: isoDateTime,
  currentPeriodEnd: isoDateTime,
});
export type CompSubscriptionResponse = z.infer<typeof compSubscriptionResponse>;
export const webhookResponse = z.object({ handled: z.boolean(), duplicate: z.boolean() });
export type WebhookResponse = z.infer<typeof webhookResponse>;
