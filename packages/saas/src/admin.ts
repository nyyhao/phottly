import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config';
import { change, history } from './credits';
import { ServiceError, transaction } from './database';
import type { Activity, AdminReport, Member, Payment } from './shared';

const target = { id: z.uuid(), user: z.uuid(), reason: z.string().trim().min(3).max(240) };
export const actionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    ...target,
    action: z.literal('adjust'),
    delta: z
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine((n) => n !== 0),
  }),
  z.strictObject({ ...target, action: z.literal('suspend') }),
  z.strictObject({ ...target, action: z.literal('restore') }),
]);

function requireAdmin(db: DatabaseSync, config: Config, actor: Member) {
  const account = db.prepare('SELECT email FROM accounts WHERE id=? AND suspended=0').get(actor.id);
  if (!actor.admin || !account || !config.admins.includes(String(account.email)))
    throw new ServiceError(403, 'Admin access required.');
}

export function accountActivity(
  db: DatabaseSync,
  config: Config,
  actor: Member,
  user: string,
  before?: number,
) {
  requireAdmin(db, config, actor);
  if (!db.prepare('SELECT 1 FROM accounts WHERE id=?').get(user))
    throw new ServiceError(404, 'Account not found.');
  return history(db, user, before);
}

export function administer(db: DatabaseSync, config: Config, actor: Member, input: unknown) {
  requireAdmin(db, config, actor);
  const op = actionSchema.parse(input);
  return transaction(db, () => {
    const account = db.prepare('SELECT email,suspended FROM accounts WHERE id=?').get(op.user);
    if (!account) throw new ServiceError(404, 'Account not found.');
    const delta = op.action === 'adjust' ? op.delta : 0;
    const prior = db.prepare('SELECT actor,target,action,delta,reason FROM audit WHERE request=?').get(op.id);
    if (prior) {
      if (
        prior.actor !== actor.id ||
        prior.target !== op.user ||
        prior.delta !== delta ||
        prior.action !== op.action ||
        prior.reason !== op.reason
      )
        throw new ServiceError(409, 'This request was already used.');
      return;
    }
    if (op.action === 'adjust') {
      change(db, {
        account: op.user,
        kind: 'adjust',
        delta,
        event: 'admin:' + op.id,
        label: 'Admin adjustment',
      });
    } else {
      const suspend = op.action === 'suspend';
      if (suspend && (op.user === actor.id || config.admins.includes(String(account.email))))
        throw new ServiceError(403, 'An administrator cannot be suspended.');
      if (suspend === !!account.suspended) throw new ServiceError(409, 'Account access has already changed.');
      db.prepare('UPDATE accounts SET suspended=? WHERE id=?').run(Number(suspend), op.user);
      db.prepare('DELETE FROM logins WHERE account=?').run(op.user);
    }
    db.prepare('INSERT INTO audit(request,actor,target,action,delta,reason,time) VALUES(?,?,?,?,?,?,?)').run(
      op.id,
      actor.id,
      op.user,
      op.action,
      delta,
      op.reason,
      Date.now(),
    );
  });
}

export function report(
  db: DatabaseSync,
  config: Config,
  actor: Member,
  search: string,
  page: number,
): AdminReport {
  requireAdmin(db, config, actor);
  const query = search.trim().toLowerCase();
  const day = 86400000;
  const start = Math.floor(Date.now() / day) * day - 6 * day;
  const filters = 'instr(a.email,?)>0';
  // Count a charge on the original UTC day unless it was returned for a failed job.
  const charged = `l.kind='generation' AND NOT EXISTS
    (SELECT 1 FROM ledger r WHERE r.event='failed:'||substr(l.event,5))`;
  const matches = db.prepare('SELECT count(*) AS n FROM accounts a WHERE ' + filters).get(query);
  const rows = db
    .prepare(
      `SELECT a.id,a.email,a.joined,a.suspended,a.balance,a.customer IS NOT NULL AS customer,
    (SELECT count(*) FROM ledger l WHERE l.account=a.id AND ${charged}) AS outputs,
    o.name AS plan,o.status
    FROM accounts a LEFT JOIN orders o ON o.account=a.id AND o.state='active' AND o.kind='monthly'
    WHERE ${filters} ORDER BY a.joined DESC,a.id LIMIT 15 OFFSET ?`,
    )
    .all(query, page * 15);
  const users = rows.map((r) => ({
    id: String(r.id),
    email: String(r.email),
    joined: Number(r.joined),
    balance: Number(r.balance),
    outputs: Number(r.outputs),
    suspended: !!r.suspended,
    admin: config.admins.includes(String(r.email)),
    customer: !!r.customer,
    plan: r.plan ? String(r.plan) : null,
    status: r.status ? String(r.status) : null,
  }));
  const counts = db
    .prepare(
      `SELECT count(*) AS accounts,coalesce(sum(suspended),0) AS suspended,
    coalesce(sum(max(balance,0)),0) AS outstanding,
    (SELECT count(*) FROM orders WHERE state='active' AND status='active') AS active
    FROM accounts`,
    )
    .get()!;
  const usage = db
    .prepare(
      `SELECT date(time/1000,'unixepoch') AS date,-sum(delta) AS credits,count(*) AS outputs
    FROM ledger l WHERE ${charged} AND time>=? GROUP BY date`,
    )
    .all(start);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start + i * day).toISOString().slice(0, 10);
    const row = usage.find((row) => row.date === date);
    return { date, credits: Number(row?.credits ?? 0), outputs: Number(row?.outputs ?? 0) };
  });
  const gross = db
    .prepare('SELECT currency,sum(amount) AS amount FROM receipts GROUP BY currency ORDER BY currency')
    .all() as AdminReport['gross'];
  const payments = db
    .prepare(
      `SELECT r.id,a.email,o.name AS offer,r.amount,r.currency,r.credits,r.reversed,r.time
    FROM receipts r JOIN accounts a ON r.account=a.id JOIN orders o ON o.id=r.source
    ORDER BY r.time DESC LIMIT 50`,
    )
    .all() as Payment[];
  const audit = db
    .prepare(
      `SELECT l.id,l.time,x.email AS actor,y.email AS target,l.reason,l.delta,l.action FROM audit l
    JOIN accounts x ON x.id=l.actor JOIN accounts y ON y.id=l.target ORDER BY l.id DESC LIMIT 50`,
    )
    .all() as Activity[];
  return {
    users,
    matches: Number(matches?.n),
    gross,
    week,
    payments,
    audit,
    signup: config.signup,
    billing: config.billing ? (config.billing.live ? 'live' : 'test') : 'off',
    totals: {
      accounts: Number(counts.accounts),
      active: Number(counts.active),
      suspended: Number(counts.suspended),
      outstanding: Number(counts.outstanding),
      spent: week.reduce((n, d) => n + d.credits, 0),
    },
  };
}
