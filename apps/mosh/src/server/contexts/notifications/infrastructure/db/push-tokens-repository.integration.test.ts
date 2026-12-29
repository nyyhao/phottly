import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { PushToken } from '../../application/ports';
import { createPushTokensRepository } from './push-tokens-repository';
const { db, close } = connectTestDatabase();
const repository = createPushTokensRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@push-tokens.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function token(overrides: Partial<PushToken> = {}): PushToken {
  const now = new Date();
  return {
    id: randomUUID(),
    userId: owner,
    token: `expo-${randomUUID()}`,
    platform: 'ios',
    deviceName: 'iPhone',
    createdAt: now,
    lastRegisteredAt: now,
    ...overrides,
  };
}
describe('createPushTokensRepository', () => {
  it('upserts a token and lists it for the owner', async () => {
    const row = token();
    await uow.run((tx) => repository.upsert(tx, row));
    const listed = await repository.listForUser(owner);
    expect(listed).toContainEqual(row);
  });
  it('re-registering the same (user, token) updates the row instead of duplicating it', async () => {
    const row = token();
    await uow.run((tx) => repository.upsert(tx, row));
    const later = new Date(row.lastRegisteredAt.getTime() + 60000);
    await uow.run((tx) => repository.upsert(tx, { ...row, deviceName: 'new device', lastRegisteredAt: later }));
    const listed = await repository.listForUser(owner);
    const matching = listed.filter((entry) => entry.token === row.token);
    expect(matching).toHaveLength(1);
    expect(matching[0]).toMatchObject({ deviceName: 'new device' });
  });
  it('removes only the named tokens', async () => {
    const keep = token();
    const drop = token();
    await uow.run(async (tx) => {
      await repository.upsert(tx, keep);
      await repository.upsert(tx, drop);
    });
    await uow.run((tx) => repository.remove(tx, owner, [drop.token]));
    const listed = (await repository.listForUser(owner)).map((entry) => entry.token);
    expect(listed).toContain(keep.token);
    expect(listed).not.toContain(drop.token);
  });
  it('removeAllForUser clears every token for that account', async () => {
    const a = token();
    const b = token();
    await uow.run(async (tx) => {
      await repository.upsert(tx, a);
      await repository.upsert(tx, b);
    });
    await uow.run((tx) => repository.removeAllForUser(tx, owner));
    expect(await repository.listForUser(owner)).toEqual([]);
  });
});
