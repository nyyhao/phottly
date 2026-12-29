import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createProfileRepository } from './profile-repository';
const { db, close } = connectTestDatabase();
const repository = createProfileRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@profiles.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('ProfileRepository', () => {
  it('ensure creates the row with defaults, and is a no-op the second time', async () => {
    await uow.run((tx) => repository.ensure(tx, owner));
    const first = await repository.get(owner);
    expect(first).toMatchObject({ userId: owner, audience: 'unset', audienceSetAt: null, onboardedAt: null });
    await uow.run((tx) => repository.ensure(tx, owner));
    await expect(repository.get(owner)).resolves.toEqual(first);
  });
  it('setAudience upserts even when no row exists yet', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@profiles.example`}, '{"provider":"google"}')`,
    );
    try {
      const setAt = new Date('2026-09-16T12:00:00Z');
      await uow.run((tx) => repository.setAudience(tx, user, 'woman', setAt));
      await expect(repository.get(user)).resolves.toMatchObject({ audience: 'woman', audienceSetAt: setAt });
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('setOnboardedAt upserts and reads back the timestamp', async () => {
    const onboardedAt = new Date('2026-09-16T12:30:00Z');
    await uow.run((tx) => repository.setOnboardedAt(tx, owner, onboardedAt));
    await expect(repository.get(owner)).resolves.toMatchObject({ onboardedAt });
  });
  it('a missing account reads as null, not a default row', async () => {
    await expect(repository.get(randomUUID() as UserId)).resolves.toBeNull();
  });
});
