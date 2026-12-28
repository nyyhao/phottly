import './provider.mjs';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

// Only the isolated Playwright server imports this file. No real email, key or payment is used.
const provider = globalThis.fetch;
Object.assign(process.env, {
  PHOTTLY_MODE: 'saas',
  PHOTTLY_SAAS_SECRET: randomUUID(),
  PHOTTLY_ADMIN_EMAILS: 'owner@example.org',
  PHOTTLY_REGISTRATION: 'open',
  PHOTTLY_MAIL_FROM: 'studio@example.org',
  RESEND_API_KEY: 'email-fixture',
  PHOTTLY_WELCOME_CREDITS: '25',
  PHOTTLY_RATES: JSON.stringify({ image: 2, videoSecond: 4 }),
  GEMINI_API_KEY: 'browser-fixture',
  STRIPE_SECRET_KEY: ['sk', 'test', 'browser'].join('_'),
  STRIPE_WEBHOOK_SECRET: ['whsec', 'playwright', 'fixture'].join('_'),
  PHOTTLY_OFFERS: JSON.stringify([
    { id: 'mini', name: 'Top up', price: 'price_mini', kind: 'pack', credits: 100 },
    { id: 'plus', name: 'Studio Plus', price: 'price_plus', kind: 'monthly', credits: 500 },
  ]),
});
let session;
globalThis.fetch = async (input, init) => {
  const raw = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
  if (raw === 'https://api.resend.com/emails') {
    const body = JSON.parse(init.body);
    const code = body.text.match(/\d{8}/)?.[0];
    if (!body.to[0].endsWith('@example.org') || !code) throw new Error('Unexpected test mailbox');
    writeFileSync('.next/test-inbox.json', JSON.stringify({ email: body.to[0], code }), { mode: 0o600 });
    return Response.json({ id: randomUUID() });
  }
  if (raw.startsWith('https://api.stripe.com/v1/')) {
    const name = new URL(raw).pathname;
    const params = new URLSearchParams(String(init?.body));
    if (name.startsWith('/v1/prices/')) {
      const monthly = name.endsWith('price_plus');
      return Response.json({
        id: name.split('/').pop(),
        active: true,
        livemode: false,
        billing_scheme: 'per_unit',
        currency: 'usd',
        unit_amount: monthly ? 2400 : 700,
        type: monthly ? 'recurring' : 'one_time',
        recurring: monthly ? { interval: 'month', interval_count: 1, usage_type: 'licensed' } : null,
      });
    }
    if (name === '/v1/customers') return Response.json({ id: 'cus_' + randomUUID() });
    if (name === '/v1/checkout/sessions') {
      const id = params.get('client_reference_id');
      if (params.get('mode') === 'subscription') {
        if (
          params.get('subscription_data[metadata][phottly_order]') !== id ||
          params.get('line_items[0][price]') !== 'price_plus'
        )
          throw new Error('Invalid subscription order');
        writeFileSync(
          '.next/test-plan-order.json',
          JSON.stringify({ id, customer: params.get('customer') }),
          { mode: 0o600 },
        );
        return Response.json({ id: 'cs_' + randomUUID(), url: 'https://checkout.stripe.com/plan' });
      }
      session = {
        id: 'cs_' + randomUUID(),
        client_reference_id: id,
        mode: 'payment',
        customer: params.get('customer'),
        metadata: { phottly_order: id },
        amount_total: 700,
        currency: 'usd',
        livemode: false,
        status: 'complete',
        payment_status: 'paid',
        payment_intent: 'pi_' + randomUUID(),
        line_items: { has_more: false, data: [{ price: { id: 'price_mini' }, quantity: 1 }] },
      };
      writeFileSync('.next/test-checkout.json', JSON.stringify(session), { mode: 0o600 });
      return Response.json({ id: session.id, url: 'https://checkout.stripe.com/fixture' });
    }
    if (session && name === '/v1/checkout/sessions/' + session.id) return Response.json(session);
    if (name.startsWith('/v1/invoices/') || name.startsWith('/v1/subscriptions/')) {
      const { plan, invoice } = JSON.parse(readFileSync('.next/test-plan.json', 'utf8'));
      if (name === '/v1/subscriptions/' + plan.id) return Response.json(plan);
      if (name === '/v1/invoices/' + invoice.id) return Response.json(invoice);
    }
    if (name === '/v1/billing_portal/sessions')
      return Response.json({ url: 'https://billing.stripe.com/fixture' });
    throw new Error('Unexpected test billing request');
  }
  return provider(input, init);
};
