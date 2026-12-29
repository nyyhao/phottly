import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { Refund } from '../../application/ports';
import { createRefundRepository } from './refund-repository';
const { db, close } = connectTestDatabase();
const repository = createRefundRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@refund.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function refund(overrides: Partial<Refund> = {}): Refund {
  return {
    id: randomUUID(),
    userId: owner,
    provider: 'stripe',
    providerRefundId: `re_${randomUUID()}`,
    kind: 'refund',
    purchaseId: null,
    subscriptionId: null,
    amountMinor: BigInt(1000),
    currency: 'USD',
    creditsRequested: 2500,
    creditsClawedBack: 2500,
    clawbackEntryId: null,
    reason: 'Stripe credit purchase refund',
    createdAt: new Date('2026-09-16T12:00:00Z'),
    ...overrides,
  };
}
describe('RefundRepository', () => {
  it('inserts and reads back by (provider, providerRefundId)', async () => {
    const record = refund();
    await uow.run((tx) => repository.insert(tx, record));
    await expect(repository.getByProviderRefundId('stripe', record.providerRefundId)).resolves.toEqual(record);
  });
  it('a dispute is stored with kind "dispute"', async () => {
    const record = refund({ providerRefundId: `dispute:${randomUUID()}`, kind: 'dispute' });
    await uow.run((tx) => repository.insert(tx, record));
    await expect(repository.getByProviderRefundId('stripe', record.providerRefundId)).resolves.toMatchObject({
      kind: 'dispute',
    });
  });
  it('refuses a second refund with the same (provider, providerRefundId)', async () => {
    const record = refund();
    await uow.run((tx) => repository.insert(tx, record));
    await expect(
      uow.run((tx) => repository.insert(tx, refund({ providerRefundId: record.providerRefundId }))),
    ).rejects.toMatchObject({
      kind: 'conflict',
      code: 'billing.refund_already_recorded',
    });
  });
  it('two concurrent inserts with the same refund id: exactly one wins', async () => {
    const providerRefundId = `re_${randomUUID()}`;
    const results = await Promise.allSettled([
      uow.run((tx) => repository.insert(tx, refund({ providerRefundId }))),
      uow.run((tx) => repository.insert(tx, refund({ providerRefundId }))),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const conflicted = results.filter(
      (result) =>
        result.status === 'rejected' &&
        (
          result.reason as {
            code?: string;
          }
        ).code === 'billing.refund_already_recorded',
    );
    expect(fulfilled).toHaveLength(1);
    expect(conflicted).toHaveLength(1);
  });
});
