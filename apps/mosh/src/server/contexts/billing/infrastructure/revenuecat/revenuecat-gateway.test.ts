import { describe, expect, it } from 'vitest';
import { createRevenueCatGateway } from './revenuecat-gateway';
const SECRET = 'rc_test_secret';
function body(event: Record<string, unknown>): string {
  return JSON.stringify({ event });
}
describe('createRevenueCatGateway: verifyWebhookEvent', () => {
  it('accepts the raw secret as the Authorization header', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(body({ id: 'evt_1', type: 'NON_RENEWING_PURCHASE' }), SECRET, false);
    expect(event).toMatchObject({ eventId: 'evt_1' });
  });
  it('accepts a Bearer-prefixed secret', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({ id: 'evt_1', type: 'NON_RENEWING_PURCHASE' }),
      `Bearer ${SECRET}`,
      false,
    );
    expect(event).toMatchObject({ eventId: 'evt_1' });
  });
  it('throws billing.invalid_webhook_signature for a wrong secret', () => {
    const gateway = createRevenueCatGateway(SECRET);
    expect(() => gateway.verifyWebhookEvent(body({ id: 'evt_1' }), 'wrong', false)).toThrow(
      expect.objectContaining({ code: 'billing.invalid_webhook_signature' }),
    );
  });
  it('throws billing.invalid_webhook_signature with no Authorization header at all', () => {
    const gateway = createRevenueCatGateway(SECRET);
    expect(() => gateway.verifyWebhookEvent(body({ id: 'evt_1' }), null, false)).toThrow(
      expect.objectContaining({ code: 'billing.invalid_webhook_signature' }),
    );
  });
  it('throws billing.malformed_webhook_payload for invalid JSON', () => {
    const gateway = createRevenueCatGateway(SECRET);
    expect(() => gateway.verifyWebhookEvent('not json', SECRET, false)).toThrow(
      expect.objectContaining({ code: 'billing.malformed_webhook_payload' }),
    );
  });
  it('throws billing.malformed_webhook_payload when "event" is missing', () => {
    const gateway = createRevenueCatGateway(SECRET);
    expect(() => gateway.verifyWebhookEvent(JSON.stringify({}), SECRET, false)).toThrow(
      expect.objectContaining({ code: 'billing.malformed_webhook_payload' }),
    );
  });
  it('drops a sandbox event when sandbox is not allowed', () => {
    const gateway = createRevenueCatGateway(SECRET);
    expect(gateway.verifyWebhookEvent(body({ id: 'evt_1', environment: 'SANDBOX' }), SECRET, false)).toBeNull();
  });
  it('keeps a sandbox event when sandbox is explicitly allowed', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({ id: 'evt_1', type: 'NON_RENEWING_PURCHASE', environment: 'SANDBOX' }),
      SECRET,
      true,
    );
    expect(event).toMatchObject({ eventId: 'evt_1', livemode: false });
  });
  it('production events are livemode', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({ id: 'evt_1', type: 'NON_RENEWING_PURCHASE', environment: 'PRODUCTION' }),
      SECRET,
      false,
    );
    expect(event).toMatchObject({ livemode: true });
  });
  it('builds a synthetic event id when RevenueCat sends none', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({ type: 'NON_RENEWING_PURCHASE', transaction_id: 'txn_1', purchased_at_ms: 1700000000000 }),
      SECRET,
      false,
    );
    expect(event?.eventId).toBe('NON_RENEWING_PURCHASE:txn_1:1700000000000');
  });
  it('normalizes NON_RENEWING_PURCHASE to consumable_purchase', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({
        id: 'evt_1',
        type: 'NON_RENEWING_PURCHASE',
        app_user_id: 'user-1',
        product_id: 'studio_credits_6500',
        transaction_id: 'txn_1',
        price_in_purchased_currency: 19.99,
        currency: 'USD',
        store: 'APP_STORE',
        environment: 'PRODUCTION',
      }),
      SECRET,
      false,
    );
    expect(event?.body).toEqual({
      kind: 'consumable_purchase',
      data: {
        appUserId: 'user-1',
        productId: 'studio_credits_6500',
        transactionId: 'txn_1',
        priceUsd: 19.99,
        currency: 'USD',
        store: 'APP_STORE',
        environment: 'PRODUCTION',
      },
    });
  });
  it.each([
    'INITIAL_PURCHASE',
    'RENEWAL',
    'UNCANCELLATION',
    'PRODUCT_CHANGE',
    'EXPIRATION',
    'BILLING_ISSUE',
    'CANCELLATION',
  ])('normalizes %s to subscription_event, carrying the RevenueCat event type through', (type) => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({
        id: 'evt_1',
        type,
        app_user_id: 'user-1',
        product_id: 'studio_pro_monthly',
        original_transaction_id: 'orig_1',
        purchased_at_ms: 1726000000000,
        expiration_at_ms: 1728600000000,
      }),
      SECRET,
      false,
    );
    expect(event?.body).toMatchObject({
      kind: 'subscription_event',
      eventType: type,
      data: {
        appUserId: 'user-1',
        productId: 'studio_pro_monthly',
        originalTransactionId: 'orig_1',
        purchasedAt: new Date(1726000000000),
        expirationAt: new Date(1728600000000),
      },
    });
  });
  it('normalizes REFUND', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({
        id: 'evt_1',
        type: 'REFUND',
        app_user_id: 'user-1',
        product_id: 'studio_credits_6500',
        transaction_id: 'txn_1',
      }),
      SECRET,
      false,
    );
    expect(event?.body).toEqual({
      kind: 'refund',
      data: {
        appUserId: 'user-1',
        productId: 'studio_credits_6500',
        eventId: 'evt_1',
        transactionId: 'txn_1',
        originalTransactionId: null,
        store: null,
        environment: null,
      },
    });
  });
  it('normalizes TRANSFER', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(
      body({ id: 'evt_1', type: 'TRANSFER', transferred_from: ['user-1'], transferred_to: ['user-2'] }),
      SECRET,
      false,
    );
    expect(event?.body).toEqual({
      kind: 'transfer',
      data: { transferredFrom: ['user-1'], transferredTo: ['user-2'] },
    });
  });
  it('normalizes an unknown event type to "ignored"', () => {
    const gateway = createRevenueCatGateway(SECRET);
    const event = gateway.verifyWebhookEvent(body({ id: 'evt_1', type: 'SUBSCRIPTION_PAUSED' }), SECRET, false);
    expect(event?.body).toEqual({ kind: 'ignored' });
  });
});
