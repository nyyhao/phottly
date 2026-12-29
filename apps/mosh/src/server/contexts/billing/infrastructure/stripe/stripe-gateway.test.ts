import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createStripeGateway } from './stripe-gateway';
import type { StripeClient } from './stripe-client';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const WEBHOOK_SECRET = 'whsec_test';
function fakeClient(overrides: Partial<StripeClient> = {}): StripeClient & {
  checkoutCalls: unknown[];
  portalCalls: unknown[];
  customerCalls: unknown[];
  couponRetrieveCalls: string[];
  couponCreateCalls: unknown[];
} {
  const checkoutCalls: unknown[] = [];
  const portalCalls: unknown[] = [];
  const customerCalls: unknown[] = [];
  const couponRetrieveCalls: string[] = [];
  const couponCreateCalls: unknown[] = [];
  return {
    checkoutCalls,
    portalCalls,
    customerCalls,
    couponRetrieveCalls,
    couponCreateCalls,
    checkout: {
      sessions: {
        create: async (params) => {
          checkoutCalls.push(params);
          return { url: 'https://checkout.stripe.test/session' } as never;
        },
      },
    },
    billingPortal: {
      sessions: {
        create: async (params) => {
          portalCalls.push(params);
          return { url: 'https://billing.stripe.test/portal' } as never;
        },
      },
    },
    customers: {
      create: async (params) => {
        customerCalls.push(params);
        return { id: 'cus_new' } as never;
      },
    },
    coupons: {
      retrieve: async (id) => {
        couponRetrieveCalls.push(id);
        const error = new Error('No such coupon') as Error & {
          code: string;
        };
        error.code = 'resource_missing';
        throw error;
      },
      create: async (params) => {
        couponCreateCalls.push(params);
        return {} as never;
      },
    },
    invoices: { retrieve: async () => ({}) as never },
    webhooks: {
      constructEvent: (payload, signature, secret) => {
        if (signature !== 'valid-sig' || secret !== WEBHOOK_SECRET) throw new Error('bad signature');
        return JSON.parse(payload as string) as never;
      },
    },
    ...overrides,
  };
}
describe('createStripeGateway: checkout and portal', () => {
  it('a credit pack checkout builds a payment-mode session with inline price data', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    const result = await gateway.createCheckoutSession({
      mode: 'credit_pack',
      userId: owner,
      customerId: 'cus_1',
      packId: 'credits-5000',
      credits: 5000,
      priceUsd: 19.99,
      metadata: { userId: owner, productType: 'credits', packId: 'credits-5000' },
      successUrl: 'https://app.example/success',
      cancelUrl: 'https://app.example/cancel',
    });
    expect(result).toEqual({ redirectUrl: 'https://checkout.stripe.test/session' });
    expect(client.checkoutCalls).toEqual([
      expect.objectContaining({
        mode: 'payment',
        customer: 'cus_1',
        metadata: { userId: owner, productType: 'credits', packId: 'credits-5000' },
        line_items: [expect.objectContaining({ price_data: expect.objectContaining({ unit_amount: 1999 }) })],
      }),
    ]);
  });
  it('a subscription checkout with a coupon disables promotion codes', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await gateway.createCheckoutSession({
      mode: 'subscription',
      userId: owner,
      customerId: 'cus_1',
      planTier: 'atelier',
      billingCycle: 'monthly',
      priceUsd: 49,
      couponId: 'WINBACK25M',
      metadata: { userId: owner, productType: 'subscription', planTier: 'atelier', billingCycle: 'monthly' },
      successUrl: 'https://app.example/success',
      cancelUrl: 'https://app.example/cancel',
    });
    expect(client.checkoutCalls).toEqual([
      expect.objectContaining({
        mode: 'subscription',
        discounts: [{ coupon: 'WINBACK25M' }],
        allow_promotion_codes: undefined,
        subscription_data: { metadata: expect.objectContaining({ planTier: 'atelier' }) },
      }),
    ]);
  });
  it('a subscription checkout without a coupon allows promotion codes', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await gateway.createCheckoutSession({
      mode: 'subscription',
      userId: owner,
      customerId: null,
      planTier: 'studio',
      billingCycle: 'yearly',
      priceUsd: 288,
      couponId: null,
      metadata: { userId: owner, productType: 'subscription', planTier: 'studio', billingCycle: 'yearly' },
      successUrl: 'https://app.example/success',
      cancelUrl: 'https://app.example/cancel',
    });
    expect(client.checkoutCalls).toEqual([
      expect.objectContaining({ allow_promotion_codes: true, discounts: undefined, customer: undefined }),
    ]);
  });
  it('opens the billing portal', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await expect(gateway.createBillingPortalSession('cus_1', 'https://app.example/account')).resolves.toEqual({
      url: 'https://billing.stripe.test/portal',
    });
    expect(client.portalCalls).toEqual([{ customer: 'cus_1', return_url: 'https://app.example/account' }]);
  });
  it('ensureCustomer returns the existing id without calling Stripe', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await expect(gateway.ensureCustomer(owner, 'cus_existing')).resolves.toBe('cus_existing');
    expect(client.customerCalls).toEqual([]);
  });
  it('ensureCustomer creates one when there is none', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await expect(gateway.ensureCustomer(owner, null)).resolves.toBe('cus_new');
    expect(client.customerCalls).toEqual([{ metadata: { userId: owner } }]);
  });
  it('ensureWinbackCoupon creates the coupon when Stripe reports it missing', async () => {
    const client = fakeClient();
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await gateway.ensureWinbackCoupon('WINBACK25M', 25);
    expect(client.couponRetrieveCalls).toEqual(['WINBACK25M']);
    expect(client.couponCreateCalls).toEqual([{ id: 'WINBACK25M', percent_off: 25, duration: 'once' }]);
  });
  it('ensureWinbackCoupon is a no-op when the coupon already exists', async () => {
    const client = fakeClient({
      coupons: {
        retrieve: async () => ({}) as never,
        create: async () => {
          throw new Error('should not be called');
        },
      },
    });
    const gateway = createStripeGateway(client, WEBHOOK_SECRET);
    await expect(gateway.ensureWinbackCoupon('WINBACK25M', 25)).resolves.toBeUndefined();
  });
});
describe('createStripeGateway: verifyWebhookEvent', () => {
  it.each([true, false])('rejects a signed event from the wrong Stripe environment (live=%s)', (live) => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET, live);
    expect(() =>
      gateway.verifyWebhookEvent(eventPayload('checkout.session.completed', {}, !live), 'valid-sig'),
    ).toThrow(expect.objectContaining({ code: 'billing.webhook_environment' }));
  });
  function eventPayload(type: string, object: unknown, livemode = false): string {
    return JSON.stringify({ id: 'evt_1', type, livemode, data: { object } });
  }
  it('throws billing.invalid_webhook_signature when the signature does not check out', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    expect(() => gateway.verifyWebhookEvent(eventPayload('checkout.session.completed', {}), 'wrong-sig')).toThrow(
      expect.objectContaining({ code: 'billing.invalid_webhook_signature' }),
    );
  });
  it('throws billing.invalid_webhook_signature when there is no signature header at all', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    expect(() => gateway.verifyWebhookEvent(eventPayload('checkout.session.completed', {}), null)).toThrow(
      expect.objectContaining({ code: 'billing.invalid_webhook_signature' }),
    );
  });
  it('normalizes checkout.session.completed', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const raw = eventPayload('checkout.session.completed', {
      id: 'cs_1',
      payment_status: 'paid',
      customer: 'cus_1',
      subscription: null,
      payment_intent: { id: 'pi_1' },
      amount_total: 1999,
      currency: 'usd',
      metadata: { userId: owner },
    });
    const event = gateway.verifyWebhookEvent(raw, 'valid-sig');
    expect(event).toMatchObject({
      eventId: 'evt_1',
      eventType: 'checkout.session.completed',
      body: {
        kind: 'checkout_completed',
        data: {
          sessionId: 'cs_1',
          paid: true,
          customerId: 'cus_1',
          paymentIntentId: 'pi_1',
          amountTotalMinor: 1999,
        },
      },
    });
  });
  it('normalizes customer.subscription.created and .updated to subscription_updated, reading the item’s own period', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET, true);
    const subscription = {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active',
      cancel_at_period_end: false,
      canceled_at: null,
      created: 1700000000,
      metadata: { planTier: 'atelier' },
      items: {
        data: [{ current_period_start: 1726000000, current_period_end: 1728600000, price: { id: 'price_1' } }],
      },
    };
    for (const type of ['customer.subscription.created', 'customer.subscription.updated']) {
      const event = gateway.verifyWebhookEvent(eventPayload(type, subscription, true), 'valid-sig');
      expect(event.body).toMatchObject({
        kind: 'subscription_updated',
        data: {
          subscriptionId: 'sub_1',
          customerId: 'cus_1',
          status: 'active',
          priceId: 'price_1',
          environment: 'production',
          currentPeriodStart: new Date(1726000000 * 1000),
          currentPeriodEnd: new Date(1728600000 * 1000),
        },
      });
    }
  });
  it('maps incomplete and incomplete_expired to past_due and canceled', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const base = {
      id: 'sub_1',
      customer: 'cus_1',
      cancel_at_period_end: false,
      canceled_at: null,
      created: 1700000000,
      metadata: {},
      items: { data: [] },
    };
    const incomplete = gateway.verifyWebhookEvent(
      eventPayload('customer.subscription.updated', { ...base, status: 'incomplete' }),
      'valid-sig',
    );
    expect(incomplete.body).toMatchObject({ data: { status: 'past_due' } });
    const expired = gateway.verifyWebhookEvent(
      eventPayload('customer.subscription.updated', { ...base, status: 'incomplete_expired' }),
      'valid-sig',
    );
    expect(expired.body).toMatchObject({ data: { status: 'canceled' } });
  });
  it('normalizes customer.subscription.deleted', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const subscription = {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'canceled',
      cancel_at_period_end: false,
      canceled_at: 1726000000,
      created: 1700000000,
      metadata: {},
      items: { data: [] },
    };
    const event = gateway.verifyWebhookEvent(
      eventPayload('customer.subscription.deleted', subscription),
      'valid-sig',
    );
    expect(event.body).toMatchObject({
      kind: 'subscription_deleted',
      data: { subscriptionId: 'sub_1', canceledAt: new Date(1726000000 * 1000) },
    });
  });
  it('normalizes invoice.paid, reading the subscription id from parent.subscription_details', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const invoice = { id: 'in_1', parent: { subscription_details: { subscription: 'sub_1' } } };
    const event = gateway.verifyWebhookEvent(eventPayload('invoice.paid', invoice), 'valid-sig');
    expect(event.body).toEqual({ kind: 'invoice_paid', data: { invoiceId: 'in_1', subscriptionId: 'sub_1' } });
  });
  it('invoice.paid with no subscription parent normalizes to a null subscription id', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const invoice = { id: 'in_1', parent: null };
    const event = gateway.verifyWebhookEvent(eventPayload('invoice.paid', invoice), 'valid-sig');
    expect(event.body).toEqual({ kind: 'invoice_paid', data: { invoiceId: 'in_1', subscriptionId: null } });
  });
  it('normalizes invoice.payment_failed', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const invoice = { id: 'in_1', parent: { subscription_details: { subscription: { id: 'sub_1' } } } };
    const event = gateway.verifyWebhookEvent(eventPayload('invoice.payment_failed', invoice), 'valid-sig');
    expect(event.body).toEqual({ kind: 'invoice_payment_failed', data: { subscriptionId: 'sub_1' } });
  });
  it('normalizes charge.refunded, preferring the latest refund id and falling back to a cumulative key', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const withRefund = {
      id: 'ch_1',
      payment_intent: 'pi_1',
      customer: 'cus_1',
      amount_refunded: 1000,
      amount_captured: 2000,
      currency: 'usd',
      refunds: { data: [{ id: 're_1' }] },
    };
    const event = gateway.verifyWebhookEvent(eventPayload('charge.refunded', withRefund), 'valid-sig');
    expect(event.body).toEqual({
      kind: 'charge_refunded',
      data: {
        chargeId: 'ch_1',
        paymentIntentId: 'pi_1',
        customerId: 'cus_1',
        amountRefundedMinor: 1000,
        amountCapturedMinor: 2000,
        currency: 'usd',
        refundId: 're_1',
      },
    });
    const withoutRefundList = { ...withRefund, refunds: undefined };
    const fallback = gateway.verifyWebhookEvent(eventPayload('charge.refunded', withoutRefundList), 'valid-sig');
    expect(fallback.body).toMatchObject({ data: { refundId: 'ch_1:refunded:1000' } });
  });
  it('normalizes charge.dispute.created and .funds_withdrawn', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const dispute = { id: 'dp_1', charge: 'ch_1', payment_intent: 'pi_1', amount: 3999, currency: 'usd' };
    const created = gateway.verifyWebhookEvent(eventPayload('charge.dispute.created', dispute), 'valid-sig');
    expect(created.body).toEqual({
      kind: 'dispute_created',
      data: { disputeId: 'dp_1', chargeId: 'ch_1', paymentIntentId: 'pi_1', amountMinor: 3999, currency: 'usd' },
    });
    const withdrawn = gateway.verifyWebhookEvent(
      eventPayload('charge.dispute.funds_withdrawn', dispute),
      'valid-sig',
    );
    expect(withdrawn.body).toMatchObject({ kind: 'dispute_funds_withdrawn' });
  });
  it('normalizes an unhandled event type to "ignored"', () => {
    const gateway = createStripeGateway(fakeClient(), WEBHOOK_SECRET);
    const event = gateway.verifyWebhookEvent(eventPayload('payment_intent.succeeded', {}), 'valid-sig');
    expect(event.body).toEqual({ kind: 'ignored' });
  });
});
