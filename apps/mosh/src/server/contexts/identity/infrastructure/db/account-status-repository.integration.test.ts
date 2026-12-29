import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createAccountStatusRepository } from './account-status-repository';
const { db, close } = connectTestDatabase();
const active = randomUUID() as UserId;
const banned = randomUUID() as UserId;
const expiredBan = randomUUID() as UserId;
const softDeleted = randomUUID() as UserId;
const missing = randomUUID() as UserId;
async function insertAuthUser(id: UserId) {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@account-status.example`}, '{"provider":"google"}')`,
  );
}
beforeAll(async () => {
  await insertAuthUser(active);
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data, banned_until) values (${banned}, ${`${banned}@account-status.example`}, '{"provider":"google"}', now() + interval '1 day')`,
  );
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data, banned_until) values (${expiredBan}, ${`${expiredBan}@account-status.example`}, '{"provider":"google"}', now() - interval '1 day')`,
  );
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data, deleted_at) values (${softDeleted}, ${`${softDeleted}@account-status.example`}, '{"provider":"google"}', now())`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id in (${active}, ${banned}, ${expiredBan}, ${softDeleted})`);
  await close();
});
describe('createAccountStatusRepository', () => {
  it('is active for an ordinary account row', async () => {
    const repository = createAccountStatusRepository(db);
    expect(await repository.isActive(active)).toBe(true);
  });
  it('is inactive for a missing account — a deleted account\u2019s unexpired token dies here', async () => {
    const repository = createAccountStatusRepository(db);
    expect(await repository.isActive(missing)).toBe(false);
  });
  it('is inactive while banned_until is in the future and active again once it has passed', async () => {
    const repository = createAccountStatusRepository(db);
    expect(await repository.isActive(banned)).toBe(false);
    expect(await repository.isActive(expiredBan)).toBe(true);
  });
  it('is inactive for a soft-deleted row (deleted_at set)', async () => {
    const repository = createAccountStatusRepository(db);
    expect(await repository.isActive(softDeleted)).toBe(false);
  });
  it('reflects a ban flip on the next call — the cache is a ttl, not a snapshot', async () => {
    let tick = Date.now();
    const repository = createAccountStatusRepository(db, { ttlMs: 60000, now: () => tick });
    const userId = randomUUID() as UserId;
    await insertAuthUser(userId);
    try {
      expect(await repository.isActive(userId)).toBe(true);
      await db.execute(sql`update auth.users set banned_until = now() + interval '1 day' where id = ${userId}`);
      tick += 61000;
      expect(await repository.isActive(userId)).toBe(false);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${userId}`);
    }
  });
});
