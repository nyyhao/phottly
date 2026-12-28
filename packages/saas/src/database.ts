import type { DatabaseSync } from 'node:sqlite';

export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Hold the write lock only for synchronous SQLite operations.
export function transaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = run();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function initialize(db: DatabaseSync) {
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, joined INTEGER NOT NULL,
      suspended INTEGER NOT NULL DEFAULT 0, customer TEXT UNIQUE,
      balance INTEGER NOT NULL DEFAULT 0 CHECK(abs(balance) <= 9007199254740991)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS code_email ON challenges(email,created);
    CREATE INDEX IF NOT EXISTS code_time ON challenges(created);
    CREATE TABLE IF NOT EXISTS logins (
      digest TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts, expires INTEGER NOT NULL,
      admin INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS login_account ON logins(account);
    CREATE TABLE IF NOT EXISTS limits (
      account TEXT NOT NULL REFERENCES accounts, action TEXT NOT NULL,
      since INTEGER NOT NULL, attempts INTEGER NOT NULL, PRIMARY KEY(account,action)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL REFERENCES accounts,
      event TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, label TEXT NOT NULL,
      delta INTEGER NOT NULL, balance INTEGER NOT NULL, time INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ledger_account ON ledger(account,id);
    CREATE INDEX IF NOT EXISTS ledger_time ON ledger(time,kind);
    CREATE TABLE IF NOT EXISTS reservations (
      account TEXT NOT NULL REFERENCES accounts, batch TEXT NOT NULL, PRIMARY KEY(account,batch)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, request TEXT NOT NULL UNIQUE,
      actor TEXT NOT NULL REFERENCES accounts, target TEXT NOT NULL REFERENCES accounts,
      action TEXT NOT NULL, delta INTEGER NOT NULL, reason TEXT NOT NULL, time INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts, product TEXT NOT NULL,
      kind TEXT NOT NULL, name TEXT NOT NULL, price TEXT NOT NULL, credits INTEGER NOT NULL,
      amount INTEGER NOT NULL, currency TEXT NOT NULL, created INTEGER NOT NULL,
      state TEXT NOT NULL, checkout TEXT UNIQUE, subscription TEXT UNIQUE,
      status TEXT, ends INTEGER NOT NULL DEFAULT 0, periodEnd INTEGER, updated INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS orders_account ON orders(account,state);
    CREATE UNIQUE INDEX IF NOT EXISTS one_subscription ON orders(account)
      WHERE kind='monthly' AND state IN ('pending','active');
    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts, source TEXT NOT NULL REFERENCES orders,
      intent TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL CHECK(amount>0), currency TEXT NOT NULL,
      credits INTEGER NOT NULL, reversed INTEGER NOT NULL DEFAULT 0, time INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS receipt_time ON receipts(time);
    CREATE TABLE IF NOT EXISTS reversals (
      id TEXT PRIMARY KEY, intent TEXT NOT NULL, amount INTEGER NOT NULL, final INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS reversal_intent ON reversals(intent);
    CREATE TABLE IF NOT EXISTS stripe_events (id TEXT PRIMARY KEY, time INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS service_flags (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  `);
}

// Test purchases must never finance work on a live installation.
export function bindBilling(db: DatabaseSync, billing: { live: boolean } | null) {
  if (!billing) return;
  const mode = billing.live ? 'live' : 'test';
  const current = db.prepare("SELECT value FROM service_flags WHERE key='stripe_mode'");
  if (current.get()?.value === mode) return;
  db.prepare("INSERT OR IGNORE INTO service_flags(key,value) VALUES('stripe_mode',?)").run(mode);
  if (current.get()?.value !== mode)
    throw new ServiceError(503, 'Use separate data directories for Stripe test and live billing.');
}

export function rateLimit(db: DatabaseSync, account: string, action: 'generation' | 'billing') {
  const max = action === 'generation' ? 20 : 10;
  const now = Date.now();
  const result = db
    .prepare(
      `INSERT INTO limits(account,action,since,attempts) VALUES(?,?,?,1)
    ON CONFLICT(account,action) DO UPDATE SET
    since=CASE WHEN since<=? THEN excluded.since ELSE since END,
    attempts=CASE WHEN since<=? THEN 1 ELSE attempts+1 END
    RETURNING attempts`,
    )
    .get(account, action, now, now - 60_000, now - 60_000);
  if (Number(result?.attempts) > max)
    throw new ServiceError(429, 'Too many requests. Try again in a minute.');
}
