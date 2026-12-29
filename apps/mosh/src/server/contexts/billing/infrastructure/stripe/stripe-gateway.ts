import type Stripe from 'stripe';
import { AppError } from '@/server/kernel/domain/errors';
import { billingErrors } from '../../application/errors';
import type {
  StartStripeCheckoutInput,
  StripeChargeRefunded,
  StripeCheckoutCompleted,
  StripeDisputeEvent,
  StripeGateway,
  StripeInvoicePaid,
  StripeSubscriptionSnapshot,
  StripeWebhookEvent,
  StripeWebhookEventBody,
} from '../../application/ports';
import type { SubscriptionStatus } from '../../domain/vocabulary';
import type { StripeClient } from './stripe-client';
export function createStripeGateway(client: StripeClient, webhookSecret: string, liveMode = false): StripeGateway {
  return {
    async createCheckoutSession(input) {
      const session = await client.checkout.sessions.create(
        buildSessionParams(input),
        input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
      );
      if (!session.url) {
        throw new AppError(
          'unavailable',
          'billing.stripe_session_missing_url',
          'Stripe did not return a checkout URL.',
        );
      }
      return { redirectUrl: session.url };
    },
    async createBillingPortalSession(customerId, returnUrl) {
      const session = await client.billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
      return { url: session.url };
    },
    async ensureCustomer(userId, existingCustomerId) {
      if (existingCustomerId) return existingCustomerId;
      const customer = await client.customers.create({ metadata: { userId } });
      return customer.id;
    },
    async ensureWinbackCoupon(couponId, percentOff) {
      try {
        await client.coupons.retrieve(couponId);
        return;
      } catch (error) {
        if (!isStripeErrorCode(error, 'resource_missing')) throw error;
      }
      try {
        await client.coupons.create({ id: couponId, percent_off: percentOff, duration: 'once' });
      } catch (error) {
        if (!isStripeErrorCode(error, 'resource_already_exists')) throw error;
      }
    },
    verifyWebhookEvent(payload, signatureHeader): StripeWebhookEvent {
      if (!signatureHeader) throw billingErrors.invalidWebhookSignature('stripe');
      let event: Stripe.Event;
      try {
        event = client.webhooks.constructEvent(payload, signatureHeader, webhookSecret);
      } catch {
        throw billingErrors.invalidWebhookSignature('stripe');
      }
      if (event.livemode !== liveMode)
        throw new AppError(
          'invalid',
          'billing.webhook_environment',
          'The Stripe event belongs to a different billing environment.',
        );
      return { eventId: event.id, eventType: event.type, livemode: event.livemode, body: toBody(event) };
    },
  };
}
function buildSessionParams(input: StartStripeCheckoutInput): Stripe.Checkout.SessionCreateParams {
  const shared = {
    customer: input.customerId ?? undefined,
    metadata: { ...input.metadata },
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  };
  if (input.mode === 'credit_pack') {
    return {
      ...shared,
      mode: 'payment',
      payment_intent_data: { metadata: { ...input.metadata } },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: Math.round(input.priceUsd * 100),
            product_data: { name: `${input.credits.toLocaleString('en-US')} credits (${input.packId})` },
          },
        },
      ],
    };
  }
  const discounts = input.couponId ? [{ coupon: input.couponId }] : undefined;
  return {
    ...shared,
    mode: 'subscription',
    allow_promotion_codes: discounts ? undefined : true,
    discounts,
    subscription_data: { metadata: { ...input.metadata } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(input.priceUsd * 100),
          recurring: { interval: input.billingCycle === 'yearly' ? 'year' : 'month' },
          product_data: { name: `Phottly ${input.planTier} (${input.billingCycle})` },
        },
      },
    ],
  };
}
function toBody(event: Stripe.Event): StripeWebhookEventBody {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return {
        kind: 'checkout_completed',
        data: toCheckoutCompleted(event.data.object as Stripe.Checkout.Session),
      };
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      return {
        kind: 'subscription_updated',
        data: toSubscriptionSnapshot(event.data.object as Stripe.Subscription, event.livemode),
      };
    case 'customer.subscription.deleted':
      return {
        kind: 'subscription_deleted',
        data: toSubscriptionSnapshot(event.data.object as Stripe.Subscription, event.livemode),
      };
    case 'invoice.paid':
      return { kind: 'invoice_paid', data: toInvoicePaid(event.data.object as Stripe.Invoice) };
    case 'invoice.payment_failed':
      return {
        kind: 'invoice_payment_failed',
        data: { subscriptionId: subscriptionIdFromInvoice(event.data.object as Stripe.Invoice) },
      };
    case 'charge.refunded':
      return { kind: 'charge_refunded', data: toChargeRefunded(event.data.object as Stripe.Charge) };
    case 'charge.dispute.created':
      return { kind: 'dispute_created', data: toDisputeEvent(event.data.object as Stripe.Dispute) };
    case 'charge.dispute.funds_withdrawn':
      return { kind: 'dispute_funds_withdrawn', data: toDisputeEvent(event.data.object as Stripe.Dispute) };
    default:
      return { kind: 'ignored' };
  }
}
function idOf(
  value:
    | string
    | {
        id: string;
      }
    | null
    | undefined,
): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}
function toCheckoutCompleted(session: Stripe.Checkout.Session): StripeCheckoutCompleted {
  return {
    sessionId: session.id,
    paid: session.payment_status === 'paid',
    customerId: idOf(session.customer),
    subscriptionId: idOf(session.subscription),
    paymentIntentId: idOf(session.payment_intent),
    amountTotalMinor: session.amount_total,
    currency: session.currency,
    metadata: session.metadata ?? {},
  };
}
function normalizeSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trialing';
    case 'past_due':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    case 'unpaid':
      return 'unpaid';
    case 'paused':
      return 'paused';
    case 'incomplete':
      return 'past_due';
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'paused';
  }
}
function toSubscriptionSnapshot(subscription: Stripe.Subscription, livemode: boolean): StripeSubscriptionSnapshot {
  const item = subscription.items.data[0];
  return {
    subscriptionId: subscription.id,
    customerId: idOf(subscription.customer)!,
    status: normalizeSubscriptionStatus(subscription.status),
    currentPeriodStart: item ? new Date(item.current_period_start * 1000) : new Date(subscription.created * 1000),
    currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : new Date(subscription.created * 1000),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : null,
    priceId: item?.price.id ?? null,
    environment: livemode ? 'production' : 'sandbox',
    metadata: subscription.metadata,
  };
}
function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const details = invoice.parent?.subscription_details;
  return details ? idOf(details.subscription) : null;
}
function toInvoicePaid(invoice: Stripe.Invoice): StripeInvoicePaid {
  return { invoiceId: invoice.id!, subscriptionId: subscriptionIdFromInvoice(invoice) };
}
function toChargeRefunded(charge: Stripe.Charge): StripeChargeRefunded {
  const latestRefund = charge.refunds?.data[0] ?? null;
  return {
    chargeId: charge.id,
    paymentIntentId: idOf(charge.payment_intent),
    customerId: idOf(charge.customer),
    amountRefundedMinor: charge.amount_refunded,
    amountCapturedMinor: charge.amount_captured,
    currency: charge.currency,
    refundId: latestRefund?.id ?? `${charge.id}:refunded:${charge.amount_refunded}`,
  };
}
function toDisputeEvent(dispute: Stripe.Dispute): StripeDisputeEvent {
  return {
    disputeId: dispute.id,
    chargeId: idOf(dispute.charge)!,
    paymentIntentId: idOf(dispute.payment_intent),
    amountMinor: dispute.amount,
    currency: dispute.currency,
  };
}
function isStripeErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (
      error as {
        code?: unknown;
      }
    ).code === code
  );
}
