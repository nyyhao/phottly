import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Job, Settings } from '@/lib/studio';
import type { Task } from './providers/http';
import { StudioError } from './errors';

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
  constructor(location: string) {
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
        remote TEXT, error TEXT, mime TEXT, UNIQUE(batch,"index")
      ) STRICT;
      CREATE INDEX IF NOT EXISTS job_state ON jobs(state);
      CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS attempts (time INTEGER NOT NULL) STRICT;
    `);
  }
  path(id: string, preview = false) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw missing();
    return resolve(this.root, id + (preview ? '.webp' : '.media'));
  }
  private one(id: string) {
    return this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id) as DbRow | undefined;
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
      .prepare('SELECT rowid, * FROM jobs WHERE rowid < ? ORDER BY rowid DESC LIMIT 61')
      .all(before ?? Number.MAX_SAFE_INTEGER) as (DbRow & { rowid: number })[];
    const page = rows.slice(0, 60);
    const cursor = rows.length > 60 ? page.at(-1)!.rowid : null;
    // Keep polling older operations even if they fall outside the newest page.
    if (!before && cursor) {
      const older = this.db
        .prepare("SELECT * FROM jobs WHERE rowid < ? AND state IN ('running','submitting')")
        .all(cursor) as DbRow[];
      return { jobs: [...page, ...older].map(job), cursor };
    }
    return { jobs: page.map(job), cursor };
  }
  private expire() {
    const now = Date.now();
    this.db
      .prepare(
        `UPDATE jobs SET state='failed', remote=NULL, error=?
      WHERE (state='submitting' AND createdAt<?) OR (state='running' AND createdAt<?)`,
      )
      .run(
        'Tracking expired. Check your provider dashboard before starting another job.',
        now - 15 * minute,
        now - 24 * 60 * minute,
      );
  }
  batch(id: string) {
    return (this.db.prepare('SELECT * FROM jobs WHERE batch=? ORDER BY "index"').all(id) as DbRow[]).map(job);
  }

  // Reserve every output before the first billable call. A repeated POST with
  // the same client UUID returns the existing batch, even in a second process.
  reserve(batch: string, settings: Settings, references: number, keySource: Job['keySource']) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.expire();
      const existing = this.batch(batch);
      if (existing.length) {
        this.db.exec('COMMIT');
        return { created: false, jobs: existing };
      }
      const active = this.db
        .prepare("SELECT count(*) AS total FROM jobs WHERE state IN ('running','submitting')")
        .get();
      if (Number(active?.total) + settings.count > maxInFlight)
        throw new StudioError(429, 'Wait for an earlier generation to finish.');
      const insert = this.db
        .prepare(`INSERT INTO jobs (id,batch,"index",state,settings,keySource,createdAt,referenceCount)
        VALUES(?,?,?,'submitting',?,?,?,?)`);
      const now = Date.now();
      for (let index = 0; index < settings.count; index++) {
        insert.run(randomUUID(), batch, index, JSON.stringify(settings), keySource, now, references);
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return { created: true, jobs: this.batch(batch) };
  }
  submitted(id: string, task: Task) {
    this.db
      .prepare("UPDATE jobs SET state='running',remote=?,checkedAt=? WHERE id=? AND state='submitting'")
      .run(JSON.stringify(task), Date.now(), id);
  }
  claim(id: string, now = Date.now()): Task | null {
    this.expire();
    const row = this.db
      .prepare(
        `UPDATE jobs SET checkedAt=? WHERE id=? AND state='running'
      AND checkedAt<=? RETURNING remote`,
      )
      .get(now + 210_000, id, now - pollInterval);
    return row?.remote ? JSON.parse(String(row.remote)) : null;
  }
  release(id: string) {
    this.db.prepare("UPDATE jobs SET checkedAt=? WHERE id=? AND state='running'").run(Date.now(), id);
  }
  ready(id: string, mime: string) {
    return (
      this.db
        .prepare(
          "UPDATE jobs SET state='ready',mime=?,remote=NULL WHERE id=? AND state IN ('running','submitting')",
        )
        .run(mime, id).changes === 1
    );
  }
  fail(id: string, reason: string) {
    this.db
      .prepare(
        "UPDATE jobs SET state='failed',error=?,remote=NULL WHERE id=? AND state IN ('running','submitting')",
      )
      .run(reason, id);
  }
  favorite(id: string, enabled: boolean) {
    this.db.prepare("UPDATE jobs SET favorite=? WHERE id=? AND state='ready'").run(Number(enabled), id);
    return this.get(id);
  }
  forget(id: string) {
    this.db.prepare('DELETE FROM jobs WHERE id=?').run(id);
  }
}

function missing() {
  return new StudioError(404, 'This item is no longer in the library.');
}

const cache = globalThis as typeof globalThis & { phottlyLibrary?: Library };
export function library() {
  return (cache.phottlyLibrary ??= new Library(process.env.PHOTTLY_DATA_DIR?.trim() || '.phottly'));
}
