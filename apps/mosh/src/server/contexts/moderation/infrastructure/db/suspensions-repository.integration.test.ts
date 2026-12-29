import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createSuspension } from '../../domain/suspension';
import { createSuspensionsRepository } from './suspensions-repository';
const { db, close } = connectTestDatabase();
const repository = createSuspensionsRepository(db);
const uow = createUnitOfWork(db);
const userId = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${userId}, ${`${userId}@suspensions.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${userId}`);
  await close();
});
describe('SuspensionsRepository', () => {
  it('inserts a suspension and finds it as active', async () => {
    const suspension = createSuspension({
      id: randomUUID(),
      userId,
      kind: 'temporary',
      reason: 'Blocked prompt',
      promptExcerpt: null,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86400000),
      createdBy: null,
    });
    await uow.run((tx) => repository.insert(tx, suspension));
    const active = await repository.findActive(userId, new Date());
    expect(active?.id).toBe(suspension.id);
  });
  it('does not find an ended suspension as active', async () => {
    const other = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${other}, ${`${other}@suspensions.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) =>
        repository.insert(
          tx,
          createSuspension({
            id: randomUUID(),
            userId: other,
            kind: 'temporary',
            reason: 'x',
            promptExcerpt: null,
            startsAt: new Date(Date.now() - 2 * 86400000),
            endsAt: new Date(Date.now() - 86400000),
            createdBy: null,
          }),
        ),
      );
      expect(await repository.findActive(other, new Date())).toBeNull();
    } finally {
      await db.execute(sql`delete from auth.users where id = ${other}`);
    }
  });
  it('keeps every suspension in the history', async () => {
    const other = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${other}, ${`${other}@suspensions.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) =>
        repository.insert(
          tx,
          createSuspension({
            id: randomUUID(),
            userId: other,
            kind: 'temporary',
            reason: 'first',
            promptExcerpt: null,
            startsAt: new Date(),
            endsAt: new Date(Date.now() + 1000),
            createdBy: null,
          }),
        ),
      );
      await uow.run((tx) =>
        repository.insert(
          tx,
          createSuspension({
            id: randomUUID(),
            userId: other,
            kind: 'permanent',
            reason: 'second',
            promptExcerpt: null,
            startsAt: new Date(),
            endsAt: null,
            createdBy: null,
          }),
        ),
      );
      const history = await repository.historyForUser(other);
      expect(history).toHaveLength(2);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${other}`);
    }
  });
  it('lifts every active suspension for a user and returns the count changed', async () => {
    const other = randomUUID() as UserId;
    const admin = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${other}, ${`${other}@suspensions.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) =>
        repository.insert(
          tx,
          createSuspension({
            id: randomUUID(),
            userId: other,
            kind: 'permanent',
            reason: 'x',
            promptExcerpt: null,
            startsAt: new Date(),
            endsAt: null,
            createdBy: null,
          }),
        ),
      );
      const liftedAt = new Date();
      const changed = await uow.run((tx) => repository.liftActive(tx, other, liftedAt, admin));
      expect(changed).toBe(1);
      expect(await repository.findActive(other, new Date())).toBeNull();
      const [row] = await repository.historyForUser(other);
      expect(row?.liftedAt?.toISOString()).toBe(liftedAt.toISOString());
      expect(row?.liftedBy).toBe(admin);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${other}`);
    }
  });
  it('lifting when nothing is active changes nothing', async () => {
    const changed = await uow.run((tx) => repository.liftActive(tx, randomUUID() as UserId, new Date(), null));
    expect(changed).toBe(0);
  });
});
