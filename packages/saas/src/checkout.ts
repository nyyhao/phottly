import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import Stripe from 'stripe';
import type { Billing, Config, Product } from './config';
import { history } from './credits';
import { bindBilling, ServiceError, transaction } from './database';
import type { Member, Offer, Statement } from './shared';

export function stripeFor(db: DatabaseSync, billing: Billing) {
  bindBilling(db, billing);
  return new Stripe(billing.key, {
    httpClient: Stripe.createFetchHttpClient((url, init) =>
      fetch(url, { ...init, cache: 'no-store', redirect: 'error' }),
    ),
    timeout: 8_000,
    maxNetworkRetries: 1,
  });
}

function unavailable() {
  return new ServiceError(503, 'Billing is unavailable. Try again later.');
}

const priceCache = new Map<string, { price: Stripe.Price; expires: number }>();
async function quote(stripe: Stripe, billing: Billing, item: Product): Promise<Offer> {
  const cacheKey = (billing.live ? 'live:' : 'test:') + item.price;
  const cached = priceCache.get(cacheKey);
  const price =
    cached && cached.expires > Date.now() ? cached.price : await stripe.prices.retrieve(item.price);
  const monthly = item.kind === 'monthly';
  if (
    !price.active ||
    price.id !== item.price ||
    price.livemode !== billing.live ||
    price.billing_scheme !== 'per_unit' ||
    price.transform_quantity ||
    !price.unit_amount ||
    price.unit_amount < 1 ||
    (monthly
      ? price.type !== 'recurring' ||
        price.recurring?.interval !== 'month' ||
        price.recurring.interval_count !== 1 ||
        price.recurring.usage_type !== 'licensed'
      : price.type !== 'one_time')
  )
    throw unavailable();
  if (price !== cached?.price) priceCache.set(cacheKey, { price, expires: Date.now() + 60_000 });
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    credits: item.credits,
    amount: price.unit_amount,
    currency: price.currency,
  };
}

function customerFor(db: DatabaseSync, account: string) {
  const row = db.prepare('SELECT customer FROM accounts WHERE id=?').get(account);
  return row?.customer ? String(row.customer) : null;
}

async function ensureCustomer(db: DatabaseSync, stripe: Stripe, member: Member) {
  const existing = customerFor(db, member.id);
  if (existing) return existing;
  const result = await stripe.customers.create(
    { email: member.email, metadata: { phottly_account: member.id } },
    { idempotencyKey: 'phottly-customer-' + member.id },
  );
  db.prepare('UPDATE accounts SET customer=? WHERE id=? AND customer IS NULL').run(result.id, member.id);
  const customer = customerFor(db, member.id);
  if (!customer) throw unavailable();
  return customer;
}

export async function statement(
  db: DatabaseSync,
  config: Config,
  member: Member,
  before?: number,
): Promise<Statement> {
  const billing = config.billing;
  const offers: Offer[] = [];
  let failed = false;
  if (billing && !member.suspended && !before) {
    const stripe = stripeFor(db, billing);
    const quotes = await Promise.allSettled(billing.products.map((item) => quote(stripe, billing, item)));
    for (const result of quotes) {
      if (result.status === 'fulfilled') offers.push(result.value);
      else failed = true;
    }
  }
  const plan = db
    .prepare(
      `SELECT name,status,ends,periodEnd FROM orders
    WHERE account=? AND kind='monthly' AND state='active'`,
    )
    .get(member.id);
  const subscription = plan
    ? {
        name: String(plan.name),
        status: String(plan.status),
        ends: !!plan.ends,
        periodEnd: plan.periodEnd ? Number(plan.periodEnd) : null,
      }
    : null;
  const pending = !!db.prepare("SELECT 1 FROM orders WHERE account=? AND state='pending'").get(member.id);
  const balance = Number(db.prepare('SELECT balance FROM accounts WHERE id=?').get(member.id)?.balance);
  return {
    offers,
    subscription,
    pending,
    unavailable: failed,
    portal: !!billing && !!customerFor(db, member.id),
    balance,
    ...history(db, member.id, before),
  };
}

function destination(url: string | null, host: string) {
  if (!url || new URL(url).origin !== 'https://' + host) throw unavailable();
  return { url };
}

export async function portal(db: DatabaseSync, config: Config, member: Member) {
  const customer = customerFor(db, member.id);
  if (!config.billing || !customer) throw unavailable();
  const result = await stripeFor(db, config.billing).billingPortal.sessions.create({
    customer,
    return_url: config.origin + '/?billing=portal',
  });
  return destination(result.url, 'billing.stripe.com');
}

type Pending = {
  id: string;
  product: string;
  price: string;
  credits: number;
  checkout: string | null;
  created: number;
  state: string;
};
function claimOrder(db: DatabaseSync, account: string, item: Product, offer: Offer) {
  return transaction(db, () => {
    const active = db.prepare('SELECT 1 FROM accounts WHERE id=? AND suspended=0').get(account);
    if (!active) throw new ServiceError(403, 'Purchases are paused for this account.');
    const prior = db
      .prepare(
        `SELECT * FROM orders WHERE account=? AND state IN ('pending','active')
      AND (product=? OR (kind='monthly' AND ?='monthly')) LIMIT 1`,
      )
      .get(account, item.id, item.kind) as Pending | undefined;
    if (prior) return prior;
    const id = randomUUID();
    const created = Date.now();
    db.prepare(
      `INSERT INTO orders(id,account,product,kind,name,price,credits,amount,currency,created,state)
      VALUES(?,?,?,?,?,?,?,?,?,?,'pending')`,
    ).run(
      id,
      account,
      item.id,
      item.kind,
      item.name,
      item.price,
      item.credits,
      offer.amount,
      offer.currency,
      created,
    );
    return {
      id,
      created,
      checkout: null,
      product: item.id,
      credits: item.credits,
      price: item.price,
      state: 'pending',
    };
  });
}

export async function checkout(db: DatabaseSync, config: Config, member: Member, shown: Offer) {
  const billing = config.billing;
  const item = billing?.products.find((item) => item.id === shown.id);
  if (member.suspended) throw new ServiceError(403, 'Purchases are paused for this account.');
  if (!billing || !item) throw new ServiceError(400, 'Choose an available offer.');
  const stripe = stripeFor(db, billing);
  const offer = await quote(stripe, billing, item);
  if (
    shown.credits !== offer.credits ||
    shown.amount !== offer.amount ||
    shown.currency !== offer.currency ||
    shown.kind !== offer.kind ||
    shown.name !== offer.name
  )
    throw new ServiceError(409, 'This offer changed. Refresh your balance to review the latest price.');
  const customer = await ensureCustomer(db, stripe, member);
  let order = claimOrder(db, member.id, item, offer);
  if (order.state === 'active')
    throw new ServiceError(409, 'Manage your current subscription in the billing portal.');
  if (order.checkout) {
    const previous = await stripe.checkout.sessions.retrieve(order.checkout);
    if (
      previous.status === 'open' &&
      previous.customer === customer &&
      order.price === item.price &&
      order.credits === item.credits
    )
      return destination(previous.url, 'checkout.stripe.com');
    if (previous.status === 'expired') {
      db.prepare("UPDATE orders SET state='closed' WHERE id=? AND state='pending'").run(order.id);
      order = claimOrder(db, member.id, item, offer);
    } else
      throw new ServiceError(
        409,
        'An earlier checkout is still open or processing. Finish it before starting another.',
      );
  }
  if (
    order.price !== item.price ||
    order.credits !== item.credits ||
    order.checkout ||
    order.state !== 'pending'
  )
    throw new ServiceError(409, 'An earlier checkout is still pending.');
  const metadata = { phottly_order: order.id };
  const monthly = item.kind === 'monthly';
  const session = await stripe.checkout.sessions.create(
    {
      mode: monthly ? 'subscription' : 'payment',
      customer,
      line_items: [{ price: item.price, quantity: 1 }],
      client_reference_id: order.id,
      metadata,
      ...(monthly ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
      adaptive_pricing: { enabled: false },
      success_url: config.origin + '/?billing=success',
      cancel_url: config.origin + '/?billing=cancelled',
    },
    { idempotencyKey: 'phottly-checkout-' + order.id },
  );
  db.prepare('UPDATE orders SET checkout=? WHERE id=? AND checkout IS NULL').run(session.id, order.id);
  return destination(session.url, 'checkout.stripe.com');
}
