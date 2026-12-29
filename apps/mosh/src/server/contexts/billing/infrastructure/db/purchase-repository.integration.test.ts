import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { Purchase } from '../../application/ports';
import { createPurchaseRepository } from './purchase-repository';
const { db, close } = connectTestDatabase();
const repository = createPurchaseRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@purchase.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: randomUUID(),
    userId: owner,
    provider: 'stripe',
    providerPaymentId: `pi_${randomUUID()}`,
    packId: 'credits-5000',
    credits: 5000,
    amountMinor: BigInt(1999),
    currency: 'USD',
    taxIncluded: null,
    status: 'completed',
    purchasedAt: new Date('2026-09-16T12:00:00Z'),
    grantEntryId: randomUUID() as LedgerEntryId,
    ...overrides,
  };
}
describe('PurchaseRepository', () => {
  it('inserts and reads back by (provider, providerPaymentId)', async () => {
    const record = purchase();
    await uow.run((tx) => repository.insert(tx, record));
    await expect(repository.getByProviderPaymentId('stripe', record.providerPaymentId)).resolves.toEqual(record);
  });
  it('is null for a different provider with the same payment id', async () => {
    const record = purchase();
    await uow.run((tx) => repository.insert(tx, record));
    await expect(repository.getByProviderPaymentId('revenuecat', record.providerPaymentId)).resolves.toBeNull();
  });
  it('refuses a second purchase with the same (provider, providerPaymentId)', async () => {
    const record = purchase();
    await uow.run((tx) => repository.insert(tx, record));
    await expect(
      uow.run((tx) => repository.insert(tx, purchase({ providerPaymentId: record.providerPaymentId }))),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'billing.purchase_already_recorded' });
  });
  it('updateStatus changes the status', async () => {
    const record = purchase();
    await uow.run((tx) => repository.insert(tx, record));
    await uow.run((tx) => repository.updateStatus(tx, record.id, 'refunded'));
    await expect(repository.getByProviderPaymentId('stripe', record.providerPaymentId)).resolves.toMatchObject({
      status: 'refunded',
    });
  });
  it('two concurrent inserts with the same payment id: exactly one wins', async () => {
    const providerPaymentId = `pi_${randomUUID()}`;
    const results = await Promise.allSettled([
      uow.run((tx) => repository.insert(tx, purchase({ providerPaymentId }))),
      uow.run((tx) => repository.insert(tx, purchase({ providerPaymentId }))),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const conflicted = results.filter(
      (result) =>
        result.status === 'rejected' &&
        (
          result.reason as {
            code?: string;
          }
        ).code === 'billing.purchase_already_recorded',
    );
    expect(fulfilled).toHaveLength(1);
    expect(conflicted).toHaveLength(1);
  });
});
