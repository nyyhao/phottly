import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createAgeVerificationRepository } from './age-verification-repository';
const { db, close } = connectTestDatabase();
const repository = createAgeVerificationRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@age.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('AgeVerificationRepository', () => {
  it('is null with no verification on file', async () => {
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  it('upserts an attestation with no birth date', async () => {
    const verifiedAt = new Date('2026-09-16T12:00:00Z');
    await uow.run((tx) =>
      repository.upsert(tx, { userId: owner, birthDate: null, method: 'attestation', verifiedAt }),
    );
    await expect(repository.get(owner)).resolves.toEqual({
      userId: owner,
      birthDate: null,
      method: 'attestation',
      verifiedAt,
    });
  });
  it('lets a birth date replace a prior attestation (write-once only guards a non-null birth date)', async () => {
    const verifiedAt = new Date('2026-09-16T12:05:00Z');
    await uow.run((tx) =>
      repository.upsert(tx, { userId: owner, birthDate: '1998-04-02', method: 'birth_date', verifiedAt }),
    );
    await expect(repository.get(owner)).resolves.toEqual({
      userId: owner,
      birthDate: '1998-04-02',
      method: 'birth_date',
      verifiedAt,
    });
  });
  it("the database's write-once trigger refuses a changed birth date even calling the repository directly", async () => {
    const attempt = uow.run((tx) =>
      repository.upsert(tx, {
        userId: owner,
        birthDate: '1999-01-01',
        method: 'birth_date',
        verifiedAt: new Date(),
      }),
    );
    await expect(attempt).rejects.toMatchObject({ kind: 'conflict', code: 'accounts.birth_date_already_set' });
    await expect(repository.get(owner)).resolves.toMatchObject({ birthDate: '1998-04-02' });
  });
  it('resubmitting the SAME birth date is accepted by the trigger (no change, no violation)', async () => {
    await uow.run((tx) =>
      repository.upsert(tx, {
        userId: owner,
        birthDate: '1998-04-02',
        method: 'birth_date',
        verifiedAt: new Date(),
      }),
    );
    await expect(repository.get(owner)).resolves.toMatchObject({ birthDate: '1998-04-02' });
  });
});
