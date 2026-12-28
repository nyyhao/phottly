import type { DatabaseSync } from 'node:sqlite';
import { ServiceError } from './database';
import { unitCost, type Rates, type Entry } from './shared';

export type Scope = { account: string; rates: Rates };
type Mutation = {
  account: string;
  delta: number;
  event: string;
  kind: 'welcome' | 'generation' | 'restore' | 'adjust' | 'purchase' | 'reversal';
  label: string;
};

// A balance update and its ledger entry always belong to the same write transaction.
export function change(db: DatabaseSync, item: Mutation) {
  if (!db.isTransaction || !Number.isSafeInteger(item.delta) || !item.delta)
    throw new Error('Invalid credit transaction.');
  const { account, delta, event, kind, label } = item;
  const row = db
    .prepare('UPDATE accounts SET balance=balance+? WHERE id=? RETURNING balance')
    .get(delta, account);
  if (!row) throw new ServiceError(404, 'Account not found.');
  const balance = Number(row.balance);
  if (balance < 0 && kind === 'generation') throw insufficient();
  if (balance < 0 && delta < 0 && kind === 'adjust')
    throw new ServiceError(409, 'The deduction exceeds the available balance.');
  db.prepare('INSERT INTO ledger(account,event,kind,label,delta,balance,time) VALUES(?,?,?,?,?,?,?)').run(
    account,
    event,
    kind,
    label,
    delta,
    balance,
    Date.now(),
  );
}
function insufficient() {
  return new ServiceError(402, 'You need more credits for this generation.');
}

type Selection = Parameters<typeof unitCost>[1] & { count: number };
export function checkCredits(db: DatabaseSync, scope: Scope, settings: Selection) {
  const account = db.prepare('SELECT balance FROM accounts WHERE id=? AND suspended=0').get(scope.account);
  if (!account) throw new ServiceError(403, 'Generation is paused for this account.');
  const price = unitCost(scope.rates, settings);
  if (price <= 0) throw new ServiceError(403, 'This model is unavailable.');
  if (price * settings.count > Number(account.balance)) throw insufficient();
  return price;
}

export function reserveCredits(
  db: DatabaseSync,
  scope: Scope,
  batch: string,
  settings: Selection,
  ids: string[],
) {
  const amount = checkCredits(db, scope, settings);
  if (
    !db.prepare('INSERT OR IGNORE INTO reservations(account,batch) VALUES(?,?)').run(scope.account, batch)
      .changes
  )
    throw new ServiceError(409, 'This batch has already been processed.');
  for (const id of ids) {
    change(db, {
      account: scope.account,
      delta: -amount,
      event: 'job:' + id,
      kind: 'generation',
      label: settings.seconds ? 'Video · ' + settings.seconds + 's' : 'Image',
    });
  }
}

export function refundJob(db: DatabaseSync, account: string, jobId: string) {
  const entry = db
    .prepare('SELECT delta FROM ledger WHERE account=? AND event=?')
    .get(account, 'job:' + jobId);
  if (!entry || db.prepare('SELECT 1 FROM ledger WHERE event=?').get('failed:' + jobId)) return;
  change(db, {
    account,
    delta: -Number(entry.delta),
    event: 'failed:' + jobId,
    kind: 'restore',
    label: 'Generation failed',
  });
}

export function history(db: DatabaseSync, account: string, before = Number.MAX_SAFE_INTEGER) {
  const rows = db
    .prepare(
      'SELECT id,delta,balance,label,time FROM ledger WHERE account=? AND id<? ORDER BY id DESC LIMIT 21',
    )
    .all(account, before) as Entry[];
  return { entries: rows.slice(0, 20), next: rows.length > 20 ? rows[19]!.id : null };
}
