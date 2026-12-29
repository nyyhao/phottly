import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import type { PlanTier } from '../domain/models/plan-catalog';
import type { Subscription } from '../domain/models/subscription';
import type {
  Environment,
  Provider,
  RefundKind,
  SubscriptionStatus,
  WebhookEventStatus,
} from '../domain/vocabulary';
export type NewSubscription = Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>;
export interface SubscriptionRepository {
  insert(
    tx: Transaction,
    subscription: NewSubscription & {
      readonly id: string;
    },
  ): Promise<Subscription>;
  save(tx: Transaction, subscription: Subscription): Promise<void>;
  getById(id: string, tx?: Transaction): Promise<Subscription | null>;
  getByProviderSubscriptionId(
    provider: Provider,
    providerSubscriptionId: string,
    tx?: Transaction,
  ): Promise<Subscription | null>;
  upsertByProviderSubscriptionId(
    tx: Transaction,
    subscription: NewSubscription & {
      readonly id: string;
    },
  ): Promise<Subscription>;
  listByUserId(userId: UserId, tx?: Transaction): Promise<readonly Subscription[]>;
  listActive(now: Date): Promise<readonly Subscription[]>;
  hasEverHeldStatus(userId: UserId, statuses: readonly SubscriptionStatus[]): Promise<boolean>;
  listByProviderCustomerId(provider: Provider, providerCustomerId: string): Promise<readonly Subscription[]>;
}
export type Purchase = {
  readonly id: string;
  readonly userId: UserId;
  readonly provider: Provider;
  readonly providerPaymentId: string;
  readonly packId: string;
  readonly credits: number;
  readonly amountMinor: bigint;
  readonly currency: string;
  readonly taxIncluded: boolean | null;
  readonly status: 'completed' | 'refunded' | 'partially_refunded';
  readonly purchasedAt: Date;
  readonly grantEntryId: LedgerEntryId;
};
export interface PurchaseRepository {
  insert(tx: Transaction, purchase: Purchase): Promise<void>;
  getByProviderPaymentId(
    provider: Provider,
    providerPaymentId: string,
    tx?: Transaction,
  ): Promise<Purchase | null>;
  updateStatus(tx: Transaction, id: string, status: Purchase['status']): Promise<void>;
}
export type Refund = {
  readonly id: string;
  readonly userId: UserId;
  readonly provider: Provider;
  readonly providerRefundId: string;
  readonly kind: RefundKind;
  readonly purchaseId: string | null;
  readonly subscriptionId: string | null;
  readonly amountMinor: bigint | null;
  readonly currency: string | null;
  readonly creditsRequested: number;
  readonly creditsClawedBack: number;
  readonly clawbackEntryId: LedgerEntryId | null;
  readonly reason: string | null;
  readonly createdAt: Date;
};
export interface RefundRepository {
  insert(tx: Transaction, refund: Refund): Promise<void>;
  getByProviderRefundId(provider: Provider, providerRefundId: string, tx?: Transaction): Promise<Refund | null>;
}
export type WebhookClaim = 'claimed' | 'duplicate';
export interface WebhookEventRepository {
  claim(
    provider: Provider,
    eventId: string,
    eventType: string,
    livemode: boolean,
    payload: unknown,
    staleAfterMs: number,
  ): Promise<WebhookClaim>;
  markProcessed(provider: Provider, eventId: string): Promise<void>;
  markFailed(provider: Provider, eventId: string, error: string): Promise<void>;
  getStatus(provider: Provider, eventId: string): Promise<WebhookEventStatus | null>;
}
export interface AllowanceUsageRepository {
  tryUse(tx: Transaction, userId: UserId, allowance: string, periodStart: string, limit: number): Promise<boolean>;
  release(tx: Transaction, userId: UserId, allowance: string, periodStart: string): Promise<void>;
}
export type GrantReason = 'purchase' | 'subscription_grant';
export type GrantMovement = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reason: GrantReason;
  readonly reference: {
    readonly type: 'purchase' | 'subscription_period';
    readonly id: string;
  };
  readonly idempotencyKey: string;
};
export type ClawBackMovement = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reference: {
    readonly type: 'refund';
    readonly id: string;
  };
  readonly idempotencyKey: string;
  readonly note?: string | null;
};
export type ClawBackResult = {
  readonly entryId: LedgerEntryId | null;
  readonly balance: number;
  readonly clawedBack: number;
};
export interface CreditsLedgerPort {
  grant(
    tx: Transaction,
    movement: GrantMovement,
  ): Promise<{
    readonly entryId: LedgerEntryId;
    readonly balance: number;
  }>;
  clawBack(tx: Transaction, movement: ClawBackMovement): Promise<ClawBackResult>;
}
export type BillingOpsEvent =
  | {
      readonly kind: 'purchase';
      readonly userId: UserId;
      readonly credits: number;
      readonly priceUsd: number;
      readonly provider: Provider;
    }
  | {
      readonly kind: 'subscription_started';
      readonly userId: UserId;
      readonly planTier: PlanTier;
      readonly provider: Provider;
      readonly isRenewal: boolean;
    }
  | {
      readonly kind: 'subscription_changed';
      readonly userId: UserId;
      readonly status: SubscriptionStatus;
      readonly cancelAtPeriodEnd: boolean;
    }
  | {
      readonly kind: 'billing_issue';
      readonly userId: UserId;
      readonly provider: Provider;
    }
  | {
      readonly kind: 'refund';
      readonly userId: UserId;
      readonly creditsClawedBack: number;
      readonly creditsRequested: number;
      readonly isDispute: boolean;
    };
export interface OpsNotifier {
  notifyOps(event: BillingOpsEvent): Promise<void>;
}
export interface IdentityPort {
  accountCreatedAt(userId: UserId): Promise<Date>;
}
export type StripeCheckoutCompleted = {
  readonly sessionId: string;
  readonly paid: boolean;
  readonly customerId: string | null;
  readonly subscriptionId: string | null;
  readonly paymentIntentId: string | null;
  readonly amountTotalMinor: number | null;
  readonly currency: string | null;
  readonly metadata: Readonly<Record<string, string>>;
};
export type StripeSubscriptionSnapshot = {
  readonly subscriptionId: string;
  readonly customerId: string;
  readonly status: SubscriptionStatus;
  readonly currentPeriodStart: Date;
  readonly currentPeriodEnd: Date;
  readonly cancelAtPeriodEnd: boolean;
  readonly canceledAt: Date | null;
  readonly priceId: string | null;
  readonly environment: Environment;
  readonly metadata: Readonly<Record<string, string>>;
};
export type StripeInvoicePaid = {
  readonly invoiceId: string;
  readonly subscriptionId: string | null;
};
export type StripeChargeRefunded = {
  readonly chargeId: string;
  readonly paymentIntentId: string | null;
  readonly customerId: string | null;
  readonly amountRefundedMinor: number;
  readonly amountCapturedMinor: number;
  readonly currency: string;
  readonly refundId: string;
};
export type StripeDisputeEvent = {
  readonly disputeId: string;
  readonly chargeId: string;
  readonly paymentIntentId: string | null;
  readonly amountMinor: number;
  readonly currency: string;
};
export type StripeWebhookEventBody =
  | {
      readonly kind: 'checkout_completed';
      readonly data: StripeCheckoutCompleted;
    }
  | {
      readonly kind: 'subscription_updated';
      readonly data: StripeSubscriptionSnapshot;
    }
  | {
      readonly kind: 'subscription_deleted';
      readonly data: StripeSubscriptionSnapshot;
    }
  | {
      readonly kind: 'invoice_paid';
      readonly data: StripeInvoicePaid;
    }
  | {
      readonly kind: 'invoice_payment_failed';
      readonly data: {
        readonly subscriptionId: string | null;
      };
    }
  | {
      readonly kind: 'charge_refunded';
      readonly data: StripeChargeRefunded;
    }
  | {
      readonly kind: 'dispute_created' | 'dispute_funds_withdrawn';
      readonly data: StripeDisputeEvent;
    }
  | {
      readonly kind: 'ignored';
    };
export type StripeWebhookEvent = {
  readonly eventId: string;
  readonly eventType: string;
  readonly livemode: boolean;
  readonly body: StripeWebhookEventBody;
};
export type StartStripeCheckoutInput =
  | {
      readonly mode: 'credit_pack';
      readonly userId: UserId;
      readonly customerId: string | null;
      readonly packId: string;
      readonly credits: number;
      readonly priceUsd: number;
      readonly metadata: Readonly<Record<string, string>>;
      readonly successUrl: string;
      readonly cancelUrl: string;
      readonly idempotencyKey?: string;
    }
  | {
      readonly mode: 'subscription';
      readonly userId: UserId;
      readonly customerId: string | null;
      readonly planTier: PlanTier;
      readonly billingCycle: 'monthly' | 'yearly';
      readonly priceUsd: number;
      readonly couponId: string | null;
      readonly metadata: Readonly<Record<string, string>>;
      readonly successUrl: string;
      readonly cancelUrl: string;
      readonly idempotencyKey?: string;
    };
export interface StripeGateway {
  createCheckoutSession(input: StartStripeCheckoutInput): Promise<{
    readonly redirectUrl: string;
  }>;
  createBillingPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<{
    readonly url: string;
  }>;
  ensureCustomer(userId: UserId, existingCustomerId: string | null): Promise<string>;
  ensureWinbackCoupon(couponId: string, percentOff: number): Promise<void>;
  verifyWebhookEvent(payload: string, signatureHeader: string | null): StripeWebhookEvent;
}
export type RevenueCatConsumablePurchase = {
  readonly appUserId: string;
  readonly productId: string;
  readonly transactionId: string | null;
  readonly priceUsd: number | null;
  readonly currency: string | null;
  readonly store: string | null;
  readonly environment: string | null;
};
export type RevenueCatSubscriptionEvent = {
  readonly appUserId: string;
  readonly productId: string;
  readonly transactionId: string | null;
  readonly originalTransactionId: string | null;
  readonly purchasedAt: Date | null;
  readonly expirationAt: Date | null;
  readonly cancelReason: string | null;
  readonly store: string | null;
  readonly environment: string | null;
};
export type RevenueCatRefund = {
  readonly appUserId: string;
  readonly productId: string;
  readonly eventId: string;
  readonly transactionId: string | null;
  readonly originalTransactionId: string | null;
  readonly store: string | null;
  readonly environment: string | null;
};
export type RevenueCatTransfer = {
  readonly transferredFrom: readonly string[];
  readonly transferredTo: readonly string[];
};
export type RevenueCatWebhookEventBody =
  | {
      readonly kind: 'consumable_purchase';
      readonly data: RevenueCatConsumablePurchase;
    }
  | {
      readonly kind: 'subscription_event';
      readonly eventType: string;
      readonly data: RevenueCatSubscriptionEvent;
    }
  | {
      readonly kind: 'refund';
      readonly data: RevenueCatRefund;
    }
  | {
      readonly kind: 'transfer';
      readonly data: RevenueCatTransfer;
    }
  | {
      readonly kind: 'ignored';
    };
export type RevenueCatWebhookEvent = {
  readonly eventId: string;
  readonly eventType: string;
  readonly livemode: boolean;
  readonly body: RevenueCatWebhookEventBody;
};
export interface RevenueCatGateway {
  verifyWebhookEvent(
    rawBody: string,
    authorizationHeader: string | null,
    allowSandbox: boolean,
  ): RevenueCatWebhookEvent | null;
}
