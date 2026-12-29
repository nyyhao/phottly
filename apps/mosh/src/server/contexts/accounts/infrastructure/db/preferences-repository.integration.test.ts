import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { DEFAULT_PREFERENCES } from '../../domain/preferences';
import { createPreferencesRepository } from './preferences-repository';
const { db, close } = connectTestDatabase();
const repository = createPreferencesRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@preferences.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('PreferencesRepository', () => {
  it('is null with no row yet', async () => {
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  it('upserts the full row and reads every key back', async () => {
    const next = {
      ...DEFAULT_PREFERENCES,
      haptics: false,
      defaultAspectRatio: '16:9' as const,
      studioTourSeenAt: new Date('2026-09-01T00:00:00Z'),
    };
    await uow.run((tx) => repository.upsert(tx, owner, next));
    await expect(repository.get(owner)).resolves.toMatchObject({ ...next, userId: owner });
  });
  it("a second upsert overwrites the row rather than merging (merging is the use case's job), and bumps updatedAt", async () => {
    const first = await repository.get(owner);
    await uow.run((tx) => repository.upsert(tx, owner, DEFAULT_PREFERENCES));
    const second = await repository.get(owner);
    expect(second).toMatchObject({ ...DEFAULT_PREFERENCES, userId: owner });
    expect(second!.updatedAt.getTime()).toBeGreaterThan(first!.updatedAt.getTime());
  });
});
