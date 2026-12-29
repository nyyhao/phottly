import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createAllowanceUsageRepository } from './allowance-usage-repository';
const { db, close } = connectTestDatabase();
const repository = createAllowanceUsageRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@allowance.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('AllowanceUsageRepository', () => {
  it('the first use creates the row at 1', async () => {
    await expect(uow.run((tx) => repository.tryUse(tx, owner, 'maison_regen', '2026-09-01', 28))).resolves.toBe(
      true,
    );
  });
  it('refuses once the limit is reached, for that period only', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@allowance.example`}, '{"provider":"google"}')`,
    );
    try {
      for (let i = 0; i < 3; i += 1) {
        await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 3))).resolves.toBe(
          true,
        );
      }
      await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 3))).resolves.toBe(
        false,
      );
      await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-10-01', 3))).resolves.toBe(
        true,
      );
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('release gives back one use', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@allowance.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 1));
      await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 1))).resolves.toBe(
        false,
      );
      await uow.run((tx) => repository.release(tx, user, 'maison_regen', '2026-09-01'));
      await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 1))).resolves.toBe(
        true,
      );
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('release never goes negative', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@allowance.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) => repository.release(tx, user, 'maison_regen', '2026-09-01'));
      await expect(uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', 1))).resolves.toBe(
        true,
      );
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('never exceeds the limit under concurrent claims', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@allowance.example`}, '{"provider":"google"}')`,
    );
    try {
      const limit = 5;
      const attempts = 20;
      const results = await Promise.allSettled(
        Array.from({ length: attempts }, () =>
          uow.run((tx) => repository.tryUse(tx, user, 'maison_regen', '2026-09-01', limit)),
        ),
      );
      const granted = results.filter((result) => result.status === 'fulfilled' && result.value === true);
      expect(granted).toHaveLength(limit);
      const result = await db.execute<{
        used: number;
      }>(
        sql`select used from billing.allowance_usage where user_id = ${user} and allowance = 'maison_regen' and period_start = '2026-09-01'`,
      );
      expect(result.rows[0]?.used).toBe(limit);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
});
