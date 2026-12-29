import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { ConsentRecord } from '../../domain/consent';
import { createConsentRepository } from './consent-repository';
const { db, close } = connectTestDatabase();
const repository = createConsentRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@consents.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function record(overrides: Partial<ConsentRecord> = {}): ConsentRecord {
  return {
    id: randomUUID(),
    userId: owner,
    kind: 'ai_data_processing',
    decision: 'granted',
    version: 'v1',
    providers: ['OpenAI'],
    dataCategories: ['photos/images'],
    source: 'ai_consent_prompt',
    decidedAt: new Date(),
    ...overrides,
  };
}
describe('ConsentRepository', () => {
  it('getCurrent is null with no history', async () => {
    await expect(repository.getCurrent(owner, 'terms')).resolves.toBeNull();
  });
  it('getCurrent returns the latest row by decidedAt, ordering by history, not insert order', async () => {
    const older = record({ decidedAt: new Date('2026-09-16T10:00:00Z'), version: 'v1' });
    const newer = record({ decidedAt: new Date('2026-09-16T12:00:00Z'), version: 'v2' });
    await uow.run((tx) => repository.insert(tx, newer));
    await uow.run((tx) => repository.insert(tx, older));
    await expect(repository.getCurrent(owner, 'ai_data_processing')).resolves.toEqual(newer);
  });
  it('current consent is per kind: a `terms` history does not affect `ai_data_processing`', async () => {
    await uow.run((tx) =>
      repository.insert(
        tx,
        record({ kind: 'terms', decision: 'granted', version: null, providers: [], dataCategories: [] }),
      ),
    );
    await expect(repository.getCurrent(owner, 'ai_data_processing')).resolves.toMatchObject({
      kind: 'ai_data_processing',
    });
  });
  it('listHistory returns every row for the account across kinds, newest first', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@consents.example`}, '{"provider":"google"}')`,
    );
    try {
      const a = record({ userId: user, kind: 'terms', decidedAt: new Date('2026-09-16T09:00:00Z') });
      const b = record({ userId: user, kind: 'ai_data_processing', decidedAt: new Date('2026-09-16T11:00:00Z') });
      await uow.run((tx) => repository.insert(tx, a));
      await uow.run((tx) => repository.insert(tx, b));
      await expect(repository.listHistory(user)).resolves.toEqual([b, a]);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
});
