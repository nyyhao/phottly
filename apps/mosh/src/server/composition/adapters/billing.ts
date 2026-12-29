import { AppError } from '@/server/kernel/domain/errors';
import type {
  BillingOpsEvent as BillingSideOpsEvent,
  ClawBackMovement,
  ClawBackResult,
  CreditsLedgerPort,
  GrantMovement,
  IdentityPort,
  OpsNotifier,
  RevenueCatGateway,
  StripeGateway,
} from '@/server/contexts/billing';
import { revenueCatConfig } from '@/server/contexts/billing/infrastructure/revenuecat/config';
import { createRevenueCatGateway } from '@/server/contexts/billing/infrastructure/revenuecat/revenuecat-gateway';
import { stripeConfig } from '@/server/contexts/billing/infrastructure/stripe/config';
import { createStripeGateway } from '@/server/contexts/billing/infrastructure/stripe/stripe-gateway';
import type { makeClawBack, makeGrant } from '@/server/contexts/credits';
import type { makeGetAccountCreatedAt } from '@/server/contexts/identity';
import type { makeNotifyOps, OpsEvent as NotificationsOpsEvent } from '@/server/contexts/notifications';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Platform } from '../platform';
export type BillingCreditsAdapterDeps = {
  readonly grant: ReturnType<typeof makeGrant>;
  readonly clawBack: ReturnType<typeof makeClawBack>;
};
export function makeBillingCreditsLedgerPort(deps: BillingCreditsAdapterDeps): CreditsLedgerPort {
  return {
    grant: (tx, movement: GrantMovement) => deps.grant(movement, tx),
    async clawBack(tx, movement: ClawBackMovement): Promise<ClawBackResult> {
      return deps.clawBack(movement, tx);
    },
  };
}
export type BillingIdentityAdapterDeps = {
  readonly accountCreatedAt: ReturnType<typeof makeGetAccountCreatedAt>;
};
export function makeBillingIdentityPort(deps: BillingIdentityAdapterDeps): IdentityPort {
  return { accountCreatedAt: deps.accountCreatedAt };
}
export type BillingNotificationsAdapterDeps = {
  readonly notifyOps: ReturnType<typeof makeNotifyOps>;
};
export function makeBillingOpsNotifierPort(deps: BillingNotificationsAdapterDeps): OpsNotifier {
  return { notifyOps: (event) => deps.notifyOps(toNotificationsEvent(event)) };
}
function toNotificationsEvent(event: BillingSideOpsEvent): NotificationsOpsEvent {
  return {
    type: 'billing_event',
    userId: userIdOf(event),
    kind: event.kind,
    summary: summarize(event),
    amount: null,
  };
}
function userIdOf(event: BillingSideOpsEvent): UserId {
  return event.userId;
}
function summarize(event: BillingSideOpsEvent): string {
  switch (event.kind) {
    case 'purchase':
      return `Purchased ${event.credits} credits via ${event.provider} for $${event.priceUsd.toFixed(2)}`;
    case 'subscription_started':
      return `Started ${event.planTier} subscription via ${event.provider}${event.isRenewal ? ' (renewal)' : ''}`;
    case 'subscription_changed':
      return `Subscription now ${event.status}${event.cancelAtPeriodEnd ? ', cancels at period end' : ''}`;
    case 'billing_issue':
      return `Billing issue with ${event.provider}`;
    case 'refund':
      return `Refunded ${event.creditsClawedBack}/${event.creditsRequested} credits${event.isDispute ? ' (dispute)' : ''}`;
  }
}
export function buildBillingStripeGateway(platform: Pick<Platform, 'stripeClient'>): StripeGateway {
  const webhook = stripeConfig().STRIPE_WEBHOOK_SECRET;
  if (!platform.stripeClient || !webhook) {
    return {
      createCheckoutSession: unconfigured,
      createBillingPortalSession: unconfigured,
      ensureCustomer: unconfigured,
      ensureWinbackCoupon: unconfigured,
      verifyWebhookEvent: unconfigured,
    };
  }
  return createStripeGateway(platform.stripeClient, webhook, stripeConfig().APP_ENV === 'production');
}
export function buildBillingRevenueCatGateway(): RevenueCatGateway {
  const secret = revenueCatConfig().REVENUECAT_WEBHOOK_SECRET;
  return secret ? createRevenueCatGateway(secret) : { verifyWebhookEvent: unconfigured };
}
export function billingAllowsSandboxWebhooks(): boolean {
  const config = revenueCatConfig();
  return config.APP_ENV !== 'production' && config.REVENUECAT_ALLOW_SANDBOX;
}
function unconfigured(): never {
  throw new AppError('unavailable', 'billing.disabled', 'Billing is not configured for this studio.');
}
