import { timingSafeEqual } from 'node:crypto';
import { billingErrors } from '../../application/errors';
import type {
  RevenueCatConsumablePurchase,
  RevenueCatGateway,
  RevenueCatRefund,
  RevenueCatSubscriptionEvent,
  RevenueCatTransfer,
  RevenueCatWebhookEvent,
  RevenueCatWebhookEventBody,
} from '../../application/ports';
import { malformedWebhookPayload } from '../../domain/errors';
export function createRevenueCatGateway(webhookSecret: string): RevenueCatGateway {
  return {
    verifyWebhookEvent(rawBody, authorizationHeader, allowSandbox): RevenueCatWebhookEvent | null {
      if (!isAuthorized(authorizationHeader, webhookSecret))
        throw billingErrors.invalidWebhookSignature('revenuecat');
      const event = parseEvent(rawBody);
      if (!allowSandbox && event.environment === 'SANDBOX') return null;
      return {
        eventId: event.id ?? syntheticEventId(event),
        eventType: event.type ?? 'UNKNOWN',
        livemode: event.environment !== 'SANDBOX',
        body: toBody(event),
      };
    },
  };
}
function isAuthorized(authorizationHeader: string | null, expected: string): boolean {
  if (!authorizationHeader) return false;
  const bearer = authorizationHeader.replace(/^Bearer\s+/i, '').trim();
  return constantTimeEquals(authorizationHeader, expected) || constantTimeEquals(bearer, expected);
}
function constantTimeEquals(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
type RawRevenueCatEvent = {
  readonly id?: string;
  readonly type?: string;
  readonly app_user_id?: string;
  readonly product_id?: string;
  readonly transaction_id?: string;
  readonly original_transaction_id?: string;
  readonly purchased_at_ms?: number;
  readonly expiration_at_ms?: number | null;
  readonly price?: number | null;
  readonly price_in_purchased_currency?: number | null;
  readonly currency?: string | null;
  readonly store?: string | null;
  readonly environment?: string | null;
  readonly cancel_reason?: string | null;
  readonly transferred_from?: readonly string[] | null;
  readonly transferred_to?: readonly string[] | null;
};
function parseEvent(rawBody: string): RawRevenueCatEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw malformedWebhookPayload('revenuecat', 'body is not valid JSON');
  }
  const event = (
    parsed as {
      event?: unknown;
    } | null
  )?.event;
  if (typeof event !== 'object' || event === null) throw malformedWebhookPayload('revenuecat', 'missing "event"');
  return event as RawRevenueCatEvent;
}
function syntheticEventId(event: RawRevenueCatEvent): string {
  const key = event.transaction_id ?? event.original_transaction_id ?? event.product_id ?? 'unknown';
  const purchasedAt = event.purchased_at_ms ?? Date.now();
  return `${event.type ?? 'unknown'}:${key}:${purchasedAt}`;
}
const SUBSCRIPTION_EVENT_TYPES = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'PRODUCT_CHANGE',
  'EXPIRATION',
  'BILLING_ISSUE',
  'CANCELLATION',
]);
function toBody(event: RawRevenueCatEvent): RevenueCatWebhookEventBody {
  switch (event.type) {
    case 'NON_RENEWING_PURCHASE':
      return { kind: 'consumable_purchase', data: toConsumablePurchase(event) };
    case 'REFUND':
      return { kind: 'refund', data: toRefund(event) };
    case 'TRANSFER':
      return { kind: 'transfer', data: toTransfer(event) };
    default:
      if (event.type && SUBSCRIPTION_EVENT_TYPES.has(event.type)) {
        return { kind: 'subscription_event', eventType: event.type, data: toSubscriptionEvent(event) };
      }
      return { kind: 'ignored' };
  }
}
function toConsumablePurchase(event: RawRevenueCatEvent): RevenueCatConsumablePurchase {
  return {
    appUserId: event.app_user_id ?? '',
    productId: event.product_id ?? '',
    transactionId: event.transaction_id ?? null,
    priceUsd: event.price_in_purchased_currency ?? event.price ?? null,
    currency: event.currency ?? null,
    store: event.store ?? null,
    environment: event.environment ?? null,
  };
}
function toSubscriptionEvent(event: RawRevenueCatEvent): RevenueCatSubscriptionEvent {
  return {
    appUserId: event.app_user_id ?? '',
    productId: event.product_id ?? '',
    transactionId: event.transaction_id ?? null,
    originalTransactionId: event.original_transaction_id ?? null,
    purchasedAt: typeof event.purchased_at_ms === 'number' ? new Date(event.purchased_at_ms) : null,
    expirationAt: typeof event.expiration_at_ms === 'number' ? new Date(event.expiration_at_ms) : null,
    cancelReason: event.cancel_reason ?? null,
    store: event.store ?? null,
    environment: event.environment ?? null,
  };
}
function toRefund(event: RawRevenueCatEvent): RevenueCatRefund {
  return {
    appUserId: event.app_user_id ?? '',
    productId: event.product_id ?? '',
    eventId: event.id ?? syntheticEventId(event),
    transactionId: event.transaction_id ?? null,
    originalTransactionId: event.original_transaction_id ?? null,
    store: event.store ?? null,
    environment: event.environment ?? null,
  };
}
function toTransfer(event: RawRevenueCatEvent): RevenueCatTransfer {
  return { transferredFrom: event.transferred_from ?? [], transferredTo: event.transferred_to ?? [] };
}
