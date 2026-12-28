import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { library } from '@/server/store';
import { fitSettings } from '@/lib/studio';
import { options } from './saas-helpers';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'phottly-setup-'));
  for (const f of ['scripts/setup.mjs', '.env.example', 'packages/saas/env.example']) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    copyFileSync(f, join(root, f));
  }
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

const setup = (...args: string[]) =>
  execFileSync(process.execPath, ['scripts/setup.mjs', ...args], { cwd: root, encoding: 'utf8' });
const read = (file = '.env.local') => readFileSync(join(root, file), 'utf8');

it('generates a private SaaS secret without opening sales or printing credentials', () => {
  const output = setup('--saas');
  const first = read();
  const secret = first.match(/^PHOTTLY_SAAS_SECRET=([\w-]{43})$/m)?.[1];
  expect(secret).toBeTruthy();
  expect(output).not.toContain(secret);
  expect(first).toContain('PHOTTLY_MODE=saas');
  expect(first).toContain('PHOTTLY_REGISTRATION=closed');
  expect(first).toContain('PHOTTLY_OFFERS=[]');
  expect(first).toMatch(/^STRIPE_SECRET_KEY=$/m);
  if (process.platform !== 'win32') expect(statSync(join(root, '.env.local')).mode & 0o077).toBe(0);
  setup();
  expect(read()).toBe(first);
});

it('preserves both existing configuration files on repeated setup', () => {
  setup();
  const initial = read();
  expect(initial).toContain('PHOTTLY_MODE=studio');
  expect(initial).toMatch(/^PHOTTLY_PASSWORD=[\w-]{43}$/m);
  setup('--saas');
  const other = read('.env.saas.local');
  expect(other).toContain('PHOTTLY_MODE=saas');
  setup('--saas');
  expect(read()).toBe(initial);
  expect(read('.env.saas.local')).toBe(other);
});

it('keeps older libraries intact and rejects a Stripe mode change before opening a paid workspace', () => {
  vi.stubEnv('PHOTTLY_DATA_DIR', root);
  vi.stubEnv('PHOTTLY_MODE', 'studio');
  const legacy = new DatabaseSync(join(root, 'library.sqlite'));
  const settings = fitSettings({ prompt: 'A private draft' });
  legacy.exec(`CREATE TABLE jobs (
    id TEXT PRIMARY KEY, batch TEXT NOT NULL, "index" INTEGER NOT NULL,
    state TEXT NOT NULL, settings TEXT NOT NULL, keySource TEXT NOT NULL,
    createdAt INTEGER NOT NULL, checkedAt INTEGER NOT NULL DEFAULT 0,
    referenceCount INTEGER NOT NULL, favorite INTEGER NOT NULL DEFAULT 0,
    remote TEXT, error TEXT, mime TEXT, UNIQUE(batch,"index")
  ) STRICT`);
  legacy
    .prepare(
      `INSERT INTO jobs(id,batch,"index",state,settings,keySource,createdAt,referenceCount)
    VALUES('first','batch',0,'ready',?,'server',0,0)`,
    )
    .run(JSON.stringify(settings));
  legacy.close();
  const solo = library();
  try {
    expect(solo.get('first').settings).toEqual(settings);
    vi.stubEnv('PHOTTLY_MODE', 'saas');
    const config = options();
    const paid = library(config);
    try {
      expect(paid.root).toBe(join(root, 'saas'));
      expect(paid.list().jobs).toEqual([]);
      const live = options({ STRIPE_SECRET_KEY: ['sk', 'live', 'fixture'].join('_') });
      expect(() => library(live)).toThrow(/separate/);
      expect(library(config).db).toBe(paid.db);
    } finally {
      paid.db.close();
    }
    vi.stubEnv('PHOTTLY_MODE', 'studio');
    expect(library().get('first').settings).toEqual(settings);
    expect(solo.db.prepare("SELECT 1 FROM sqlite_schema WHERE name='accounts'").get()).toBeUndefined();
  } finally {
    solo.db.close();
  }
});
