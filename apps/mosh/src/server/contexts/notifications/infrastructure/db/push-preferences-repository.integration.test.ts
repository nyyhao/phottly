import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createPushPreferencesRepository } from './push-preferences-repository';
const { db, close } = connectTestDatabase();
const repository = createPushPreferencesRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@push-preferences.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('createPushPreferencesRepository', () => {
  it('has no row until one is written', async () => {
    expect(await repository.get(owner)).toBeNull();
  });
  it('creates the row on first write', async () => {
    await uow.run((tx) => repository.upsert(tx, owner, { runFinished: false }));
    expect(await repository.get(owner)).toMatchObject({ userId: owner, runFinished: false });
  });
  it('a second write updates the same row rather than inserting another', async () => {
    await uow.run((tx) => repository.upsert(tx, owner, { runFinished: false }));
    await uow.run((tx) => repository.upsert(tx, owner, { runFinished: true }));
    expect(await repository.get(owner)).toMatchObject({ userId: owner, runFinished: true });
  });
});
