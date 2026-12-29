import {
  grantCompSubscriptionRequest,
  openPortalRequest,
  startCheckoutRequest,
  subscriptionSummaryQuery,
  type CheckoutSessionResponse,
  type CompSubscriptionResponse,
  type CreditPacksResponse,
  type PlanCatalogResponse,
  type PortalSessionResponse,
  type StartCheckoutRequest,
  type SubscriptionSummaryResponse,
  type WebhookResponse,
} from '@/contracts/billing';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import { z } from 'zod';
import type { AdminGrantCompSubscriptionCommand } from '../../application/admin-grant-comp-subscription';
import type { PlanCatalogResult } from '../../application/get-plan-catalog';
import type { SubscriptionSummary } from '../../application/get-subscription-summary';
import type { WebCreditPack } from '../../domain/models/credit-packs';
import type { Subscription } from '../../domain/models/subscription';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type BillingRouteUseCases = {
  readonly getPlanCatalog: (actor: Actor) => Promise<PlanCatalogResult>;
  readonly listCreditPacks: () => Promise<readonly WebCreditPack[]>;
  readonly getSubscriptionSummary: (actor: Actor, userId?: UserId) => Promise<SubscriptionSummary>;
  readonly startCheckout: (
    actor: Actor,
    request: StartCheckoutRequest,
    options?: {
      readonly idempotencyKey?: string;
    },
  ) => Promise<{
    readonly redirectUrl: string;
  }>;
  readonly openBillingPortal: (
    actor: Actor,
    returnPath: string,
  ) => Promise<{
    readonly url: string;
  }>;
  readonly adminGrantCompSubscription: (
    actor: Actor,
    command: AdminGrantCompSubscriptionCommand,
  ) => Promise<Subscription>;
  readonly handleStripeEvent: (
    rawBody: string,
    signatureHeader: string | null,
  ) => Promise<{
    readonly handled: boolean;
    readonly duplicate: boolean;
  }>;
  readonly handleRevenueCatEvent: (
    rawBody: string,
    authorizationHeader: string | null,
  ) => Promise<{
    readonly handled: boolean;
    readonly duplicate: boolean;
  }>;
};
function mapPlanCatalog(result: PlanCatalogResult): PlanCatalogResponse {
  return {
    plans: result.plans.map((plan) => ({
      tier: plan.tier,
      name: plan.name,
      monthlyCredits: plan.monthlyCredits,
      entitlements: [...plan.entitlements],
      pricing: plan.pricing,
    })),
    winback: result.winback,
  };
}
function mapCreditPacks(packs: readonly WebCreditPack[]): CreditPacksResponse {
  return packs.map((pack) => ({ id: pack.id, name: pack.name, credits: pack.credits, priceUsd: pack.priceUsd }));
}
export function mapSubscriptionSummary(summary: SubscriptionSummary): SubscriptionSummaryResponse {
  if (!summary.hasActiveSubscription) return { hasActiveSubscription: false };
  return {
    hasActiveSubscription: true,
    planTier: summary.planTier,
    billingCycle: summary.billingCycle,
    monthlyCredits: summary.monthlyCredits,
    status: summary.status,
    currentPeriodEnd: summary.currentPeriodEnd.toISOString(),
    cancelAtPeriodEnd: summary.cancelAtPeriodEnd,
    provider: summary.provider,
  };
}
export function createBillingRoutes(defineRoute: DefineRoute, getUseCases: () => BillingRouteUseCases) {
  return {
    getPlanCatalog: defineRoute({
      access: 'user',
      handle: async ({ actor }): Promise<PlanCatalogResponse> =>
        mapPlanCatalog(await getUseCases().getPlanCatalog(actor)),
    }),
    listCreditPacks: defineRoute({
      access: 'user',
      handle: async (): Promise<CreditPacksResponse> => mapCreditPacks(await getUseCases().listCreditPacks()),
    }),
    getSubscriptionSummary: defineRoute({
      access: 'user',
      query: subscriptionSummaryQuery,
      handle: async ({ actor, query }): Promise<SubscriptionSummaryResponse> =>
        mapSubscriptionSummary(
          await getUseCases().getSubscriptionSummary(actor, query.userId as UserId | undefined),
        ),
    }),
    startCheckout: defineRoute({
      access: 'user',
      body: startCheckoutRequest,
      handle: async ({ actor, body, request }): Promise<CheckoutSessionResponse> =>
        getUseCases().startCheckout(actor, body, {
          idempotencyKey: request.headers.get('idempotency-key') ?? undefined,
        }),
    }),
    openBillingPortal: defineRoute({
      access: 'user',
      body: openPortalRequest,
      handle: async ({ actor, body }): Promise<PortalSessionResponse> =>
        getUseCases().openBillingPortal(actor, body.returnPath),
    }),
    grantCompSubscription: defineRoute({
      access: 'admin',
      params: z.object({ id: z.uuid().transform((id) => id as UserId) }),
      body: grantCompSubscriptionRequest,
      handle: async ({ actor, params, body }): Promise<CompSubscriptionResponse> => {
        const subscription = await getUseCases().adminGrantCompSubscription(actor, {
          userId: params.id,
          planTier: body.planTier,
          billingCycle: body.billingCycle,
          periodStart: body.periodStart ? new Date(body.periodStart) : new Date(),
          periodEnd: new Date(body.periodEnd),
        });
        return {
          subscriptionId: subscription.id,
          planTier: subscription.planTier,
          billingCycle: subscription.billingCycle,
          status: subscription.status,
          currentPeriodStart: subscription.currentPeriodStart.toISOString(),
          currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
        };
      },
    }),
    handleStripeWebhook: defineRoute({
      access: 'public',
      handle: async ({ request }): Promise<WebhookResponse> => {
        const rawBody = await request.text();
        const signature = request.headers.get('stripe-signature');
        const result = await getUseCases().handleStripeEvent(rawBody, signature);
        return { handled: result.handled, duplicate: result.duplicate };
      },
    }),
    handleRevenueCatWebhook: defineRoute({
      access: 'public',
      handle: async ({ request }): Promise<WebhookResponse> => {
        const rawBody = await request.text();
        const authorization = request.headers.get('authorization');
        const result = await getUseCases().handleRevenueCatEvent(rawBody, authorization);
        return { handled: result.handled, duplicate: result.duplicate };
      },
    }),
  };
}
