import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Stripe from 'stripe';
import { checkout, portal, statement, stripeFor } from '@phottly/saas/checkout';
import { receive } from '@phottly/saas/webhook';
import { memberFor } from '@phottly/saas/accounts';
import { report } from '@phottly/saas/admin';
import { salesConfig } from '@/server/saas';
import { business } from './saas-helpers';
import { makeInvoice, makePlan } from './stripe-fixtures';

let app: Awaited<ReturnType<typeof business>>;
let session: ReturnType<typeof makeSession>;
let invoice: ReturnType<typeof makeInvoice>;
let plan: ReturnType<typeof makePlan>;
let posts: URLSearchParams[];
let keys: string[];

function makeSession(order: string) {
  return {
    id: 'cs_one',
    mode: 'payment',
    customer: 'cus_owner',
    status: 'complete',
    payment_status: 'paid',
    livemode: false,
    metadata: { phottly_order: order },
    client_reference_id: order,
    payment_intent: 'pi_pack',
    amount_total: 800,
    currency: 'usd',
    line_items: { has_more: false, data: [{ price: { id: 'price_topup' }, quantity: 1 }] },
  };
}
async function stripeTransport(url: RequestInfo | URL, init?: RequestInit) {
  const u = new URL(String(url));
  if (u.origin !== 'https://api.stripe.com') throw new Error('Unexpected origin');
  const data = new URLSearchParams(String(init?.body));
  const monthly = u.pathname.includes('price_plus');
  const id = data.get('client_reference_id') ?? '';
  if (u.pathname.startsWith('/v1/prices/'))
    return Response.json({
      id: monthly ? 'price_plus' : 'price_topup',
      type: monthly ? 'recurring' : 'one_time',
      active: true,
      livemode: false,
      unit_amount: monthly ? 2000 : 800,
      currency: 'usd',
      billing_scheme: 'per_unit',
      recurring: monthly ? { interval: 'month', interval_count: 1, usage_type: 'licensed' } : null,
    });
  switch (u.pathname) {
    case '/v1/customers':
      return Response.json({ id: 'cus_owner' });
    case '/v1/checkout/sessions': {
      posts.push(data);
      keys.push(new Headers(init?.headers).get('idempotency-key') ?? '');
      if (data.get('mode') === 'subscription') {
        invoice = makeInvoice(id);
        plan = makePlan(id);
        return Response.json({ id: 'cs_sub', url: 'https://checkout.stripe.com/sub' });
      }
      session = makeSession(id);
      return Response.json({ id: session.id, url: 'https://checkout.stripe.com/pay' });
    }
    case '/v1/checkout/sessions/cs_one':
      return Response.json(session);
    case '/v1/checkout/sessions/cs_sub':
      return Response.json({
        id: 'cs_sub',
        customer: 'cus_owner',
        status: 'open',
        url: 'https://checkout.stripe.com/sub',
      });
    case '/v1/billing_portal/sessions':
      posts.push(data);
      return Response.json({ url: 'https://billing.stripe.com/account' });
    case '/v1/invoices/in_initial':
    case '/v1/invoices/in_next':
      return Response.json(invoice);
    case '/v1/subscriptions/sub_plus':
      return Response.json(plan);
    default:
      throw new Error('Unexpected test request');
  }
}
function signed(type: string, object: unknown, id = 'evt_' + randomUUID(), live = false, timestamp?: number) {
  const created = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify({ id, type, object: 'event', livemode: live, created, data: { object } });
  const header = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret: app.config.billing!.secret,
    timestamp: timestamp ?? created,
  });
  return { header, raw: Buffer.from(payload) };
}
function deliver(event: ReturnType<typeof signed>) {
  return receive(app.db, app.config, event.raw, event.header);
}
const pay = (type: string, object: unknown) => deliver(signed(type, object));
const start = async (id = 'top-up') => {
  const { offers } = await wallet();
  return checkout(app.db, app.config, app.member.user, {
    ...(offers.find((o) => o.id === id) ?? offers[0]!),
    id,
  });
};
const balance = () => memberFor(app.db, app.config, app.member.token)?.balance;
const wallet = () => statement(app.db, app.config, app.member.user);

beforeEach(async () => {
  app = await business();
  posts = [];
  keys = [];
  vi.stubGlobal('fetch', stripeTransport);
});
afterEach(() => {
  app.close();
  vi.unstubAllGlobals();
});

describe('Stripe orders and the customer portal', () => {
  it('uses the saved price, customer and origin without trusting a client-supplied amount', async () => {
    expect((await wallet()).offers.map((item) => item.amount)).toEqual([800, 2000]);
    await expect(start('price_topup')).rejects.toMatchObject({ status: 400 });
    await expect(start()).resolves.toEqual({ url: 'https://checkout.stripe.com/pay' });
    const form = posts[0]!;
    expect(form.get('mode')).toBe('payment');
    expect(form.get('line_items[0][price]')).toBe('price_topup');
    expect(form.get('success_url')).toBe(app.config.origin + '/?billing=success');
    expect(form.get('customer')).toBe('cus_owner');
    expect(form.get('metadata[phottly_order]')).toBe(session.client_reference_id);
    expect(keys[0]).toContain(session.client_reference_id);
    expect(balance()).toBe(20);
    const portalUrl = await portal(app.db, app.config, app.member.user);
    expect(portalUrl.url).toBe('https://billing.stripe.com/account');
    expect(posts[1]?.get('customer')).toBe('cus_owner');
    await expect(portal(app.db, app.config, app.admin.user)).rejects.toThrow(/unavailable/);
  });
  it('deduplicates parallel checkouts and reuses an open monthly session', async () => {
    const results = await Promise.all([start('plus'), start('plus')]);
    expect(results[0]).toEqual(results[1]);
    expect(new Set(keys).size).toBe(1);
    expect(app.db.prepare('SELECT count(*) AS n FROM orders').get()?.n).toBe(1);
    expect(posts[0]?.get('subscription_data[metadata][phottly_order]')).toBe(plan.metadata.phottly_order);
    await expect(start('plus')).resolves.toEqual(results[0]);
  });
  it('blocks test and live payments from sharing a database', () => {
    stripeFor(app.db, app.config.billing!);
    expect(() => stripeFor(app.db, { ...app.config.billing!, live: true })).toThrow(/separate/);
  });
  it('refuses stale offer terms before creating a customer or checkout session', async () => {
    const shown = (await wallet()).offers[0]!;
    for (const offer of [
      { ...shown, credits: 101 },
      { ...shown, amount: 100 },
      { ...shown, currency: 'eur' },
      { ...shown, kind: 'monthly' as const },
    ]) {
      await expect(checkout(app.db, app.config, app.member.user, offer)).rejects.toMatchObject({
        status: 409,
      });
    }
    expect(posts).toHaveLength(0);
    expect(memberFor(app.db, app.config, app.member.token)?.customer).toBe(false);
  });
  it('pauses sales when no model is enabled but keeps existing billing accessible', async () => {
    const { db, config, member } = app;
    expect(salesConfig(config, { FAL_KEY: 'fixture' })).toBe(config);
    const shown = (await wallet()).offers[0]!;
    await start();
    const offline = salesConfig(config, {});
    await expect(statement(db, offline, member.user)).resolves.toMatchObject({ offers: [], portal: true });
    await expect(checkout(db, offline, member.user, shown)).rejects.toMatchObject({ status: 400 });
    await expect(portal(db, offline, member.user)).resolves.toMatchObject({
      url: 'https://billing.stripe.com/account',
    });
    config.rates = { image: 0, videoSecond: 0, models: {} };
    expect(salesConfig(config, { FAL_KEY: 'fixture' }).billing?.products).toEqual([]);
  });
});

describe('Stripe fulfillment', () => {
  it('rejects bad signatures, changed bodies, stale events, wrong mode and missing headers', async () => {
    const event = signed('invoice.paid', {});
    for (const invalid of [
      { ...event, header: '' },
      { ...event, raw: Buffer.from(event.raw.toString() + ' ') },
      signed('invoice.paid', {}, 'evt_mode', true),
      signed('invoice.paid', {}, 'evt_old', false, 1),
    ]) {
      await expect(deliver(invalid)).rejects.toMatchObject({ status: 400 });
    }
    expect(balance()).toBe(20);
  });

  it('grants only after payment and only once across duplicate events and IDs', async () => {
    await start();
    await pay('checkout.session.completed', { ...session, payment_status: 'unpaid' });
    expect(balance()).toBe(20);
    const event = signed('checkout.session.async_payment_succeeded', session);
    await Promise.all([deliver(event), deliver(event)]);
    await pay('checkout.session.completed', session);
    expect(balance()).toBe(120);
    expect((await wallet()).pending).toBe(false);
    const reportData = report(app.db, app.config, app.admin.user, '', 0);
    expect(reportData.payments).toHaveLength(1);
    expect(reportData.gross).toEqual([{ currency: 'usd', amount: 800 }]);
  });

  it.each(['customer', 'quantity', 'price', 'amount', 'currency', 'reference'])(
    'rejects wrong %s and permits retry after a mismatch',
    async (field) => {
      await start();
      const event = signed('checkout.session.completed', session);
      const original = structuredClone(session);
      if (field === 'quantity') session.line_items.data[0]!.quantity = 2;
      if (field === 'price') session.line_items.data[0]!.price.id = 'price_other';
      if (field === 'customer') session.customer = 'cus_another';
      if (field === 'amount') session.amount_total = 1;
      if (field === 'currency') session.currency = 'eur';
      if (field === 'reference') session.client_reference_id = randomUUID();
      await expect(deliver(event)).rejects.toMatchObject({ status: 422 });
      expect(balance()).toBe(20);
      session = original;
      await deliver(event);
      expect(balance()).toBe(120);
    },
  );

  it('snapshots terms and grants each paid subscription invoice once, even before the subscription event', async () => {
    await start('plus');
    app.config.billing!.products = [];
    await pay('checkout.session.completed', {
      mode: 'subscription',
      payment_status: 'paid',
      metadata: plan.metadata,
    });
    await pay('invoice.payment_failed', invoice);
    expect(balance()).toBe(20);
    await pay('invoice.paid', invoice);
    await pay('customer.subscription.created', plan);
    await pay('invoice.paid', invoice);
    expect(balance()).toBe(420);
    invoice.id = 'in_next';
    invoice.billing_reason = 'subscription_cycle';
    invoice.payments.data[0]!.payment.payment_intent = 'pi_next';
    await pay('invoice.paid', invoice);
    expect(balance()).toBe(820);
    plan.cancel_at_period_end = true;
    await pay('customer.subscription.updated', plan);
    expect((await wallet()).subscription).toMatchObject({ name: 'Plus', ends: true, status: 'active' });
    await pay('customer.subscription.deleted', { ...plan, status: 'canceled' });
    await pay('customer.subscription.created', plan);
    expect((await wallet()).subscription).toBeNull();
    expect(balance()).toBe(820);
  });

  it('excludes prorations, partial or out-of-band payments and invoices for unrelated customers', async () => {
    await start('plus');
    await pay('invoice.paid', { ...invoice, billing_reason: 'subscription_update' });
    await pay('invoice.paid', { ...invoice, parent: null });
    await expect(pay('invoice.paid', { ...invoice, customer: 'cus_another' })).rejects.toMatchObject({
      status: 422,
    });
    invoice.lines.data[0]!.parent.subscription_item_details.proration = true;
    await expect(pay('invoice.paid', invoice)).rejects.toMatchObject({ status: 422 });
    invoice.lines.data[0]!.parent.subscription_item_details.proration = false;
    invoice.amount_paid = 25;
    await expect(pay('invoice.paid', invoice)).rejects.toMatchObject({ status: 422 });
    invoice.amount_paid = 2000;
    invoice.payments.data = [];
    await expect(pay('invoice.paid', invoice)).rejects.toMatchObject({ status: 422 });
    expect(balance()).toBe(20);
  });

  it('reconciles early refunds, dispute losses and wins without double reversal', async () => {
    await start();
    const refund = { id: 're_one', payment_intent: 'pi_pack', amount: 160, status: 'succeeded' };
    const dispute = { id: 'dp_one', payment_intent: 'pi_pack', amount: 800, status: 'needs_response' };
    await pay('refund.created', refund);
    await pay('checkout.session.completed', session);
    await pay('refund.updated', refund);
    expect(balance()).toBe(100);
    await pay('charge.dispute.created', dispute);
    expect(balance()).toBe(20);
    await pay('charge.dispute.closed', { ...dispute, status: 'won' });
    await pay('charge.dispute.created', dispute);
    expect(balance()).toBe(100);
    await pay('refund.updated', { ...refund, id: 're_two', amount: 640 });
    expect(balance()).toBe(20);
  });
});
