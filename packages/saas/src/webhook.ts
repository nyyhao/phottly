import type { DatabaseSync } from 'node:sqlite';
import type Stripe from 'stripe';
import { stripeFor } from './checkout';
import type { Config } from './config';
import { ServiceError, transaction } from './database';
import { grant, lookup, mismatch, reversal, type Order } from './receipts';

type Reference = string | { id: string } | null | undefined;
const reference = (item: Reference) => (typeof item === 'string' ? item : item?.id);
type Apply = () => void;

function verify(order: Order, customer: Reference, kind: 'pack' | 'monthly') {
  if (!order.customer || reference(customer) !== order.customer || order.kind !== kind) mismatch();
}

async function paidPack(
  db: DatabaseSync,
  stripe: Stripe,
  session: Stripe.Checkout.Session,
  event: Stripe.Event,
) {
  const order = lookup(db, session.metadata?.phottly_order);
  if (!order || session.mode !== 'payment' || session.payment_status !== 'paid') return;
  verify(order, session.customer, 'pack');
  if (order.checkout && order.checkout !== session.id) mismatch();
  const actual = await stripe.checkout.sessions.retrieve(session.id, { expand: ['line_items'] });
  const line = actual.line_items?.data[0];
  const intent = reference(actual.payment_intent);
  if (
    !intent ||
    actual.id !== session.id ||
    actual.livemode !== event.livemode ||
    actual.status !== 'complete' ||
    actual.mode !== 'payment' ||
    actual.payment_status !== 'paid' ||
    reference(actual.customer) !== order.customer ||
    actual.client_reference_id !== order.id ||
    actual.metadata?.phottly_order !== order.id ||
    actual.amount_total !== order.amount ||
    actual.currency !== order.currency ||
    actual.line_items?.has_more ||
    actual.line_items?.data.length !== 1 ||
    line?.price?.id !== order.price ||
    line.quantity !== 1
  )
    mismatch();
  return () => {
    if (
      !db
        .prepare(`UPDATE orders SET state='paid',checkout=? WHERE id=? AND (checkout IS NULL OR checkout=?)`)
        .run(actual.id, order.id, actual.id).changes
    )
      mismatch();
    grant(db, order, actual.id, intent, event.created * 1000, event.id);
  };
}

async function invoicePaid(db: DatabaseSync, stripe: Stripe, snapshot: Stripe.Invoice, event: Stripe.Event) {
  const details = snapshot.parent?.subscription_details;
  const order = lookup(db, details?.metadata?.phottly_order);
  if (!order || !['subscription_create', 'subscription_cycle'].includes(snapshot.billing_reason ?? ''))
    return;
  verify(order, snapshot.customer, 'monthly');
  const subscription = reference(details?.subscription);
  if (!subscription || (order.subscription && order.subscription !== subscription)) mismatch();
  const invoice = await stripe.invoices.retrieve(snapshot.id, { expand: ['payments'] });
  const line = invoice.lines.data[0];
  const payments = invoice.payments?.data.filter((p) => p.status === 'paid') ?? [];
  const intent = reference(payments[0]?.payment.payment_intent);
  if (
    invoice.id !== snapshot.id ||
    invoice.livemode !== event.livemode ||
    invoice.status !== 'paid' ||
    invoice.billing_reason !== snapshot.billing_reason ||
    reference(invoice.customer) !== order.customer ||
    reference(invoice.parent?.subscription_details?.subscription) !== subscription ||
    invoice.parent?.subscription_details?.metadata?.phottly_order !== order.id ||
    invoice.amount_remaining !== 0 ||
    invoice.amount_paid !== order.amount ||
    invoice.currency !== order.currency ||
    invoice.lines.has_more ||
    invoice.lines.data.length !== 1 ||
    line?.quantity !== 1 ||
    line.parent?.subscription_item_details?.proration !== false ||
    reference(line.pricing?.price_details?.price) !== order.price ||
    invoice.payments?.has_more ||
    payments.length !== 1 ||
    payments[0]?.amount_paid !== order.amount ||
    !intent
  )
    mismatch();
  return () => {
    if (
      !db
        .prepare(
          `UPDATE orders SET subscription=?,state=CASE WHEN state='closed' THEN state ELSE 'active' END,
      status=coalesce(status,'active') WHERE id=? AND (subscription IS NULL OR subscription=?)`,
        )
        .run(subscription, order.id, subscription).changes
    )
      mismatch();
    grant(
      db,
      order,
      invoice.id,
      intent,
      (invoice.status_transitions?.paid_at ?? event.created) * 1000,
      event.id,
    );
  };
}

async function syncPlan(
  db: DatabaseSync,
  stripe: Stripe,
  snapshot: Stripe.Subscription,
  event: Stripe.Event,
) {
  const order = lookup(db, snapshot.metadata?.phottly_order);
  if (!order) return;
  verify(order, snapshot.customer, 'monthly');
  const plan =
    event.type === 'customer.subscription.deleted'
      ? snapshot
      : await stripe.subscriptions.retrieve(snapshot.id);
  const item = plan.items.data[0];
  if (
    !item ||
    plan.id !== snapshot.id ||
    reference(plan.customer) !== order.customer ||
    plan.metadata?.phottly_order !== order.id ||
    plan.livemode !== event.livemode ||
    plan.items.has_more ||
    plan.items.data.length !== 1 ||
    item.price.id !== order.price ||
    item.quantity !== 1 ||
    (order.subscription && order.subscription !== plan.id)
  )
    mismatch();
  const closed = ['canceled', 'incomplete_expired'].includes(plan.status);
  const ends = !!(plan.cancel_at_period_end || plan.cancel_at);
  return () => {
    db.prepare(
      `UPDATE orders SET subscription=?,status=?,ends=?,periodEnd=?,state=?,updated=?
      WHERE id=? AND (subscription IS NULL OR subscription=?) AND
      ((state!='closed' AND updated<=?) OR ?=1)`,
    ).run(
      plan.id,
      plan.status,
      Number(ends),
      (plan.cancel_at ?? item.current_period_end) * 1000,
      closed ? 'closed' : 'active',
      event.created,
      order.id,
      plan.id,
      event.created,
      Number(closed),
    );
  };
}

async function effect(db: DatabaseSync, stripe: Stripe, event: Stripe.Event): Promise<Apply | undefined> {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return paidPack(db, stripe, event.data.object, event);
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const session = event.data.object;
      const order = lookup(db, session.metadata?.phottly_order);
      if (!order || reference(session.customer) !== order.customer) return;
      return () => {
        db.prepare("UPDATE orders SET state='closed' WHERE id=? AND checkout=? AND state='pending'").run(
          order.id,
          session.id,
        );
      };
    }
    case 'invoice.paid':
      return invoicePaid(db, stripe, event.data.object, event);
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      return syncPlan(db, stripe, event.data.object, event);
    case 'refund.created':
    case 'refund.updated':
    case 'refund.failed': {
      const refund = event.data.object;
      const intent = reference(refund.payment_intent);
      if (!intent || !['succeeded', 'failed', 'canceled'].includes(refund.status ?? '')) return;
      const failed = refund.status !== 'succeeded';
      return () => reversal(db, refund.id, intent, failed ? 0 : refund.amount, failed, event.id);
    }
    case 'charge.dispute.created':
    case 'charge.dispute.updated':
    case 'charge.dispute.closed': {
      const dispute = event.data.object;
      const intent = reference(dispute.payment_intent);
      if (!intent) return;
      const restored = ['won', 'prevented', 'warning_closed'].includes(dispute.status);
      return () =>
        reversal(
          db,
          dispute.id,
          intent,
          restored ? 0 : dispute.amount,
          event.type === 'charge.dispute.closed',
          event.id,
        );
    }
  }
}

export async function receive(db: DatabaseSync, config: Config, raw: Buffer, signature: string | null) {
  const billing = config.billing;
  if (!billing) throw new ServiceError(404, 'Billing is disabled.');
  const stripe = stripeFor(db, billing);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature ?? '', billing.secret);
    if (
      !event.id ||
      event.livemode !== billing.live ||
      event.account ||
      event.created > Date.now() / 1000 + 300
    )
      throw new Error();
  } catch {
    throw new ServiceError(400, 'Invalid Stripe event.');
  }
  if (db.prepare('SELECT 1 FROM stripe_events WHERE id=?').get(event.id)) return;
  // Do network reads before the write lock. Record the event and apply it atomically.
  const apply = await effect(db, stripe, event);
  if (apply)
    transaction(db, () => {
      if (
        db.prepare('INSERT OR IGNORE INTO stripe_events(id,time) VALUES(?,?)').run(event.id, Date.now())
          .changes
      )
        apply();
    });
}
