import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Job, Settings } from '@/lib/studio';
import type { Task } from './providers/http';
import { StudioError } from './errors';
import { configuration, paidMode, type Config } from '@phottly/saas/config';
import { bindBilling, initialize, transaction, rateLimit } from '@phottly/saas/database';
import { checkCredits, reserveCredits, refundJob, type Scope } from '@phottly/saas/credits';

export const pollInterval = 4000;
const maxInFlight = 8;
const minute = 60_000;

type DbRow = Omit<Job, 'settings' | 'favorite'> & {
  settings: string;
  favorite: number;
  remote: string | null;
};

function job(row: DbRow): Job {
  return {
    id: row.id,
    batch: row.batch,
    index: row.index,
    state: row.state,
    settings: JSON.parse(row.settings),
    keySource: row.keySource,
    referenceCount: row.referenceCount,
    createdAt: row.createdAt,
    error: row.error,
    favorite: !!row.favorite,
    mime: row.mime,
  };
}

export class Library {
  readonly db: DatabaseSync;
  readonly root: string;
  private readonly owner: string;
  constructor(
    location: string,
    private readonly scope?: Scope,
    shared?: DatabaseSync,
  ) {
    this.owner = scope?.account ?? '';
    if (shared) {
      this.root = location;
      this.db = shared;
      return;
    }
    this.root = resolve(location);
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    const path = resolve(this.root, 'library.sqlite');
    this.db = new DatabaseSync(path);
    chmodSync(path, 0o600);
    this.db.exec(`
      PRAGMA busy_timeout=5000;
      PRAGMA journal_mode=WAL;
      PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY, batch TEXT NOT NULL, "index" INTEGER NOT NULL,
        state TEXT NOT NULL, settings TEXT NOT NULL, keySource TEXT NOT NULL,
        createdAt INTEGER NOT NULL, checkedAt INTEGER NOT NULL DEFAULT 0,
        referenceCount INTEGER NOT NULL, favorite INTEGER NOT NULL DEFAULT 0,
        remote TEXT, error TEXT, mime TEXT, owner TEXT NOT NULL DEFAULT '', UNIQUE(owner,batch,"index")
      ) STRICT;
      CREATE INDEX IF NOT EXISTS job_state ON jobs(state);
      CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS attempts (time INTEGER NOT NULL) STRICT;
    `);
    // Older single-workspace jobs remain in the original, unowned library.
    if (!this.db.prepare("SELECT 1 FROM pragma_table_info('jobs') WHERE name='owner'").get())
      this.db.exec("ALTER TABLE jobs ADD COLUMN owner TEXT NOT NULL DEFAULT ''");
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS job_owner ON jobs(owner,state); CREATE INDEX IF NOT EXISTS job_page ON jobs(owner)',
    );
  }
  forMember(scope: Scope) {
    if (!scope.account) throw new StudioError(401, 'Sign in to continue.');
    return new Library(this.root, scope, this.db);
  }
  startUpload() {
    if (this.scope) rateLimit(this.db, this.owner, 'generation');
  }
  verifyQuote(settings: Settings, credits?: number) {
    if (this.scope && checkCredits(this.db, this.scope, settings) * settings.count !== credits)
      throw new StudioError(409, 'The price changed. Review the current credit cost and try again.');
  }
  path(id: string, preview = false) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw missing();
    return resolve(this.root, id + (preview ? '.webp' : '.media'));
  }
  private one(id: string) {
    return this.db.prepare('SELECT * FROM jobs WHERE id=? AND owner=?').get(id, this.owner) as
      DbRow | undefined;
  }
  get(id: string) {
    this.expire();
    const row = this.one(id);
    if (!row) throw missing();
    return job(row);
  }
  list(before?: number) {
    this.expire();
    const rows = this.db
      .prepare('SELECT rowid, * FROM jobs WHERE owner=? AND rowid < ? ORDER BY rowid DESC LIMIT 61')
      .all(this.owner, before ?? Number.MAX_SAFE_INTEGER) as (DbRow & { rowid: number })[];
    const page = rows.slice(0, 60);
    const cursor = rows.length > 60 ? page.at(-1)!.rowid : null;
    // Keep polling older operations even if they fall outside the newest page.
    if (!before && cursor) {
      const older = this.db
        .prepare("SELECT * FROM jobs WHERE owner=? AND rowid < ? AND state IN ('running','submitting')")
        .all(this.owner, cursor) as DbRow[];
      return { jobs: [...page, ...older].map(job), cursor };
    }
    return { jobs: page.map(job), cursor };
  }
  private expire() {
    const now = Date.now();
    const expired = this.db
      .prepare(
        `SELECT id FROM jobs WHERE owner=? AND
      ((state='submitting' AND createdAt<?) OR (state='running' AND createdAt<?))`,
      )
      .all(this.owner, now - 15 * minute, now - 24 * 60 * minute);
    for (const row of expired)
      this.fail(
        String(row.id),
        this.scope
          ? 'Tracking expired. Credits returned.'
          : 'Tracking expired. Check your provider dashboard before starting another job.',
      );
  }
  batch(id: string) {
    return (
      this.db
        .prepare('SELECT * FROM jobs WHERE owner=? AND batch=? ORDER BY "index"')
        .all(this.owner, id) as DbRow[]
    ).map(job);
  }

  // Reserve every output before the first billable call. A repeated POST with
  // the same client UUID returns the existing batch, even in a second process.
  reserve(batch: string, settings: Settings, references: number, keySource: Job['keySource']) {
    this.expire();
    return transaction(this.db, () => {
      const existing = this.batch(batch);
      if (existing.length) return { created: false, jobs: existing };
      const active = this.db
        .prepare("SELECT count(*) AS total FROM jobs WHERE owner=? AND state IN ('running','submitting')")
        .get(this.owner);
      if (Number(active?.total) + settings.count > maxInFlight)
        throw new StudioError(429, 'Wait for an earlier generation to finish.');
      const ids = Array.from({ length: settings.count }, () => randomUUID());
      if (this.scope) {
        const queued = this.db
          .prepare("SELECT count(*) AS n FROM jobs WHERE state IN ('running','submitting')")
          .get();
        if (Number(queued?.n) + settings.count > 48)
          throw new StudioError(429, 'The studio is busy. Please try again shortly.');
        reserveCredits(this.db, this.scope, batch, settings, ids);
      }
      const insert = this.db
        .prepare(`INSERT INTO jobs (id,batch,"index",state,settings,keySource,createdAt,referenceCount,owner)
        VALUES(?,?,?,'submitting',?,?,?,?,?)`);
      const now = Date.now();
      ids.forEach((id, index) =>
        insert.run(id, batch, index, JSON.stringify(settings), keySource, now, references, this.owner),
      );
      return { created: true, jobs: this.batch(batch) };
    });
  }
  submitted(id: string, task: Task) {
    this.db
      .prepare(
        "UPDATE jobs SET state='running',remote=?,checkedAt=? WHERE id=? AND owner=? AND state='submitting'",
      )
      .run(JSON.stringify(task), Date.now(), id, this.owner);
  }
  claim(id: string, now = Date.now()): Task | null {
    this.expire();
    const row = this.db
      .prepare(
        `UPDATE jobs SET checkedAt=? WHERE id=? AND owner=? AND state='running'
      AND checkedAt<=? RETURNING remote`,
      )
      .get(now + 210_000, id, this.owner, now - pollInterval);
    return row?.remote ? JSON.parse(String(row.remote)) : null;
  }
  release(id: string) {
    this.db
      .prepare("UPDATE jobs SET checkedAt=? WHERE id=? AND owner=? AND state='running'")
      .run(Date.now(), id, this.owner);
  }
  ready(id: string, mime: string) {
    return (
      this.db
        .prepare(
          "UPDATE jobs SET state='ready',mime=?,remote=NULL WHERE id=? AND owner=? AND state IN ('running','submitting')",
        )
        .run(mime, id, this.owner).changes === 1
    );
  }
  fail(id: string, reason: string) {
    transaction(this.db, () => {
      const result = this.db
        .prepare(
          "UPDATE jobs SET state='failed',error=?,remote=NULL WHERE id=? AND owner=? AND state IN ('running','submitting')",
        )
        .run(reason, id, this.owner);
      if (this.scope && result.changes) refundJob(this.db, this.owner, id);
    });
  }
  favorite(id: string, enabled: boolean) {
    this.db
      .prepare("UPDATE jobs SET favorite=? WHERE id=? AND owner=? AND state='ready'")
      .run(Number(enabled), id, this.owner);
    return this.get(id);
  }
  forget(id: string) {
    const result = this.db
      .prepare("DELETE FROM jobs WHERE id=? AND owner=? AND (owner='' OR state IN ('ready','failed'))")
      .run(id, this.owner);
    if (!result.changes) {
      if (!this.one(id)) throw missing();
      throw new StudioError(409, 'Wait for this generation to finish before deleting it.');
    }
  }
}

function missing() {
  return new StudioError(404, 'This item is no longer in the library.');
}

// The collector and request handlers can use separate Next.js bundles.
// Only share the native connection so each caller uses its own error classes.
const cache = globalThis as typeof globalThis & { phottlyConnections?: Map<string, DatabaseSync> };
export function library(config?: Config) {
  // This is private runtime storage. Never trace its contents into the build.
  const root = resolve(/* turbopackIgnore: true */ process.env.PHOTTLY_DATA_DIR?.trim() || '.phottly');
  const saas = paidMode();
  const location = saas ? resolve(root, 'saas') : root;
  const connections = (cache.phottlyConnections ??= new Map());
  const db = connections.get(location);
  const store = new Library(location, undefined, db);
  if (!db) {
    if (saas) initialize(store.db);
    connections.set(location, store.db);
  }
  if (saas) bindBilling(store.db, (config ?? configuration()).billing);
  return store;
}
