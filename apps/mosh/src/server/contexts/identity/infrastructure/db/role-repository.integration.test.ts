import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createRoleRepository } from './role-repository';
const { db, close } = connectTestDatabase();
const repository = createRoleRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const admin = randomUUID() as UserId;
beforeAll(async () => {
  for (const id of [owner, admin]) {
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@role-repo.example`}, '{"provider":"google"}')`,
    );
  }
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id in (${owner}, ${admin})`);
  await close();
});
describe('createRoleRepository', () => {
  it('defaults to member when no row exists', async () => {
    expect(await repository.getRole(owner)).toBe('member');
  });
  it('setRole to admin inserts a row', async () => {
    await uow.run((tx) => repository.setRole(tx, owner, 'admin', admin));
    expect(await repository.getRole(owner)).toBe('admin');
  });
  it('setRole to member deletes the row rather than leaving a redundant one', async () => {
    await uow.run((tx) => repository.setRole(tx, owner, 'admin', admin));
    await uow.run((tx) => repository.setRole(tx, owner, 'member', admin));
    expect(await repository.getRole(owner)).toBe('member');
    const rows = await db.execute<{ exists: number }>(
      sql`select 1 as exists from identity.user_roles where user_id = ${owner}`,
    );
    expect(rows.rows).toHaveLength(0);
  });
  it('setRole twice to admin updates in place rather than failing on a duplicate key', async () => {
    await uow.run((tx) => repository.setRole(tx, owner, 'admin', admin));
    await uow.run((tx) => repository.setRole(tx, owner, 'admin', admin));
    expect(await repository.getRole(owner)).toBe('admin');
  });
  it('deleting the account cascades its role row away', async () => {
    const doomed = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${doomed}, ${`${doomed}@role-repo.example`}, '{"provider":"google"}')`,
    );
    await uow.run((tx) => repository.setRole(tx, doomed, 'admin', admin));
    await db.execute(sql`delete from auth.users where id = ${doomed}`);
    const rows = await db.execute<{ exists: number }>(
      sql`select 1 as exists from identity.user_roles where user_id = ${doomed}`,
    );
    expect(rows.rows).toHaveLength(0);
  });
});
