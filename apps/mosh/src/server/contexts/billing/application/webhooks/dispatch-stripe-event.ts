import { makeHandleChargeRefunded, type HandleChargeRefundedDeps } from './stripe/handle-charge-refunded';
import { makeHandleCheckoutCompleted, type HandleCheckoutCompletedDeps } from './stripe/handle-checkout-completed';
import { makeHandleDispute, type HandleDisputeDeps } from './stripe/handle-dispute';
import { makeHandleInvoicePaid, type HandleInvoicePaidDeps } from './stripe/handle-invoice-paid';
import {
  makeHandleInvoicePaymentFailed,
  type HandleInvoicePaymentFailedDeps,
} from './stripe/handle-invoice-payment-failed';
import {
  makeHandleSubscriptionDeleted,
  type HandleSubscriptionDeletedDeps,
} from './stripe/handle-subscription-deleted';
import {
  makeHandleSubscriptionUpdated,
  type HandleSubscriptionUpdatedDeps,
} from './stripe/handle-subscription-updated';
import { errorMessage } from './shared/error-message';
import type { StripeGateway, StripeWebhookEventBody, WebhookEventRepository } from '../ports';
export type HandleStripeEventDeps = HandleCheckoutCompletedDeps &
  HandleSubscriptionUpdatedDeps &
  HandleSubscriptionDeletedDeps &
  HandleInvoicePaidDeps &
  HandleInvoicePaymentFailedDeps &
  HandleChargeRefundedDeps &
  HandleDisputeDeps & {
    readonly stripe: StripeGateway;
    readonly webhookEvents: WebhookEventRepository;
  };
const STALE_PROCESSING_MS = 15 * 60 * 1000;
export type HandleStripeEventResult = {
  readonly handled: boolean;
  readonly duplicate: boolean;
};
export const makeHandleStripeEvent = (deps: HandleStripeEventDeps) => {
  const handlers = {
    checkout_completed: makeHandleCheckoutCompleted(deps),
    subscription_updated: makeHandleSubscriptionUpdated(deps),
    subscription_deleted: makeHandleSubscriptionDeleted(deps),
    invoice_paid: makeHandleInvoicePaid(deps),
    invoice_payment_failed: makeHandleInvoicePaymentFailed(deps),
    charge_refunded: makeHandleChargeRefunded(deps),
    dispute_created: makeHandleDispute(deps),
    dispute_funds_withdrawn: makeHandleDispute(deps),
  };
  return async (rawBody: string, signatureHeader: string | null): Promise<HandleStripeEventResult> => {
    const event = deps.stripe.verifyWebhookEvent(rawBody, signatureHeader);
    const claim = await deps.webhookEvents.claim(
      'stripe',
      event.eventId,
      event.eventType,
      event.livemode,
      event.body,
      STALE_PROCESSING_MS,
    );
    if (claim === 'duplicate') return { handled: false, duplicate: true };
    try {
      await routeStripeEvent(handlers, event.body);
      await deps.webhookEvents.markProcessed('stripe', event.eventId);
      return { handled: true, duplicate: false };
    } catch (error) {
      await deps.webhookEvents.markFailed('stripe', event.eventId, errorMessage(error));
      throw error;
    }
  };
};
type Handlers = {
  readonly checkout_completed: ReturnType<typeof makeHandleCheckoutCompleted>;
  readonly subscription_updated: ReturnType<typeof makeHandleSubscriptionUpdated>;
  readonly subscription_deleted: ReturnType<typeof makeHandleSubscriptionDeleted>;
  readonly invoice_paid: ReturnType<typeof makeHandleInvoicePaid>;
  readonly invoice_payment_failed: ReturnType<typeof makeHandleInvoicePaymentFailed>;
  readonly charge_refunded: ReturnType<typeof makeHandleChargeRefunded>;
  readonly dispute_created: ReturnType<typeof makeHandleDispute>;
  readonly dispute_funds_withdrawn: ReturnType<typeof makeHandleDispute>;
};
async function routeStripeEvent(handlers: Handlers, body: StripeWebhookEventBody): Promise<void> {
  switch (body.kind) {
    case 'ignored':
      return;
    case 'checkout_completed':
      return handlers.checkout_completed(body.data);
    case 'subscription_updated':
      return handlers.subscription_updated(body.data);
    case 'subscription_deleted':
      return handlers.subscription_deleted(body.data);
    case 'invoice_paid':
      return handlers.invoice_paid(body.data);
    case 'invoice_payment_failed':
      return handlers.invoice_payment_failed(body.data);
    case 'charge_refunded':
      return handlers.charge_refunded(body.data);
    case 'dispute_created':
      return handlers.dispute_created(body.data);
    case 'dispute_funds_withdrawn':
      return handlers.dispute_funds_withdrawn(body.data);
  }
}
