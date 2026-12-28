import type { DatabaseSync } from 'node:sqlite';
import { change } from './credits';
import { ServiceError } from './database';

export type Order = {
  id: string;
  account: string;
  customer: string;
  name: string;
  state: string;
  kind: string;
  price: string;
  subscription: string | null;
  checkout: string | null;
  credits: number;
  amount: number;
  currency: string;
};

export function mismatch(): never {
  throw new ServiceError(422, 'The payment does not match the saved order.');
}

export function lookup(db: DatabaseSync, id?: string) {
  if (!id) return;
  return db
    .prepare(`SELECT o.*,a.customer FROM orders o JOIN accounts a ON o.account=a.id WHERE o.id=?`)
    .get(id) as Order | undefined;
}

export function grant(
  db: DatabaseSync,
  order: Order,
  source: string,
  intent: string,
  time: number,
  event: string,
) {
  const prior = db
    .prepare('SELECT id,intent,source FROM receipts WHERE id=? OR intent=?')
    .get(source, intent);
  if (prior) {
    if (prior.id !== source || prior.intent !== intent || prior.source !== order.id) mismatch();
    return;
  }
  db.prepare(
    'INSERT INTO receipts(id,account,source,intent,amount,currency,credits,time) VALUES(?,?,?,?,?,?,?,?)',
  ).run(source, order.account, order.id, intent, order.amount, order.currency, order.credits, time);
  change(db, {
    account: order.account,
    delta: order.credits,
    kind: 'purchase',
    label: order.name,
    event: 'paid:' + source,
  });
  reconcile(db, intent, event);
}

// Refunds and disputes can arrive before a payment, or be delivered more than once.
export function reversal(
  db: DatabaseSync,
  id: string,
  intent: string,
  amount: number,
  final: boolean,
  event: string,
) {
  db.prepare(
    `INSERT INTO reversals(id,intent,amount,final) VALUES(?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET amount=excluded.amount,final=excluded.final
    WHERE reversals.final=0 AND reversals.intent=excluded.intent`,
  ).run(id, intent, amount, Number(final));
  reconcile(db, intent, event);
}

function reconcile(db: DatabaseSync, intent: string, event: string) {
  const receipt = db
    .prepare('SELECT account,amount,credits,reversed FROM receipts WHERE intent=?')
    .get(intent);
  if (!receipt) return;
  const total = db
    .prepare('SELECT coalesce(sum(amount),0) AS total FROM reversals WHERE intent=?')
    .get(intent);
  const fraction = Math.min(Number(total?.total), Number(receipt.amount));
  const reversed = Math.floor((Number(receipt.credits) * fraction) / Number(receipt.amount));
  const delta = Number(receipt.reversed) - reversed;
  if (!delta) return;
  change(db, {
    account: String(receipt.account),
    delta,
    kind: 'reversal',
    event: 'reversal:' + event,
    label: delta < 0 ? 'Refund or dispute' : 'Payment restored',
  });
  db.prepare('UPDATE receipts SET reversed=? WHERE intent=?').run(reversed, intent);
}
