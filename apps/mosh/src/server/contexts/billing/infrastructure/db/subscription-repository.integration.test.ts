import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { NewSubscription } from '../../application/ports';
import { createSubscriptionRepository } from './subscription-repository';
const { db, close } = connectTestDatabase();
const repository = createSubscriptionRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@subscription.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function newSubscription(overrides: Partial<NewSubscription> = {}): NewSubscription {
  return {
    userId: owner,
    provider: 'stripe',
    providerSubscriptionId: randomUUID(),
    providerCustomerId: 'cus_1',
    providerProductId: 'price_1',
    grantedBy: null,
    store: 'stripe',
    planTier: 'atelier',
    billingCycle: 'monthly',
    monthlyCredits: 30000,
    status: 'active',
    currentPeriodStart: new Date('2026-09-01T00:00:00Z'),
    currentPeriodEnd: new Date('2026-10-01T00:00:00Z'),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    environment: 'production',
    originalTransactionId: null,
    ...overrides,
  };
}
describe('SubscriptionRepository', () => {
  it('inserts and reads back by id', async () => {
    const id = randomUUID();
    const saved = await uow.run((tx) => repository.insert(tx, { id, ...newSubscription() }));
    expect(saved).toMatchObject({ id, userId: owner, planTier: 'atelier', monthlyCredits: 30000 });
    await expect(repository.getById(id)).resolves.toMatchObject({ id });
  });
  it('an unknown plan tier check refuses the insert', async () => {
    const id = randomUUID();
    await expect(
      uow.run((tx) => repository.insert(tx, { id, ...newSubscription({ planTier: 'unknown-tier' as never }) })),
    ).rejects.toThrow();
  });
  it('the manual-provider check: providerSubscriptionId is required for every other provider', async () => {
    const id = randomUUID();
    await expect(
      uow.run((tx) => repository.insert(tx, { id, ...newSubscription({ providerSubscriptionId: null }) })),
    ).rejects.toThrow();
  });
  it('a manual comp may have a null providerSubscriptionId', async () => {
    const id = randomUUID();
    const saved = await uow.run((tx) =>
      repository.insert(tx, {
        id,
        ...newSubscription({ provider: 'manual', providerSubscriptionId: null, grantedBy: owner }),
      }),
    );
    expect(saved).toMatchObject({ provider: 'manual', providerSubscriptionId: null });
  });
  it('save updates the row', async () => {
    const id = randomUUID();
    await uow.run((tx) => repository.insert(tx, { id, ...newSubscription() }));
    const current = (await repository.getById(id))!;
    await uow.run((tx) => repository.save(tx, { ...current, status: 'past_due' }));
    await expect(repository.getById(id)).resolves.toMatchObject({ status: 'past_due' });
  });
  it('getByProviderSubscriptionId finds the right row', async () => {
    const id = randomUUID();
    const providerSubscriptionId = randomUUID();
    await uow.run((tx) => repository.insert(tx, { id, ...newSubscription({ providerSubscriptionId }) }));
    await expect(repository.getByProviderSubscriptionId('stripe', providerSubscriptionId)).resolves.toMatchObject({
      id,
    });
    await expect(repository.getByProviderSubscriptionId('revenuecat', providerSubscriptionId)).resolves.toBeNull();
  });
  it('upsertByProviderSubscriptionId inserts when missing, updates in place otherwise', async () => {
    const providerSubscriptionId = randomUUID();
    const first = await uow.run((tx) =>
      repository.upsertByProviderSubscriptionId(tx, {
        id: randomUUID(),
        ...newSubscription({ providerSubscriptionId }),
      }),
    );
    const second = await uow.run((tx) =>
      repository.upsertByProviderSubscriptionId(tx, {
        id: randomUUID(),
        ...newSubscription({ providerSubscriptionId, status: 'past_due' }),
      }),
    );
    expect(second.id).toBe(first.id);
    expect(second.status).toBe('past_due');
    await expect(repository.listByUserId(owner)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: first.id })]),
    );
  });
  it('listActive returns only active/trialing rows with a future period end', async () => {
    const activeId = randomUUID();
    const expiredId = randomUUID();
    const canceledId = randomUUID();
    const now = new Date('2026-09-16T12:00:00Z');
    await uow.run((tx) =>
      repository.insert(tx, { id: activeId, ...newSubscription({ providerSubscriptionId: randomUUID() }) }),
    );
    await uow.run((tx) =>
      repository.insert(tx, {
        id: expiredId,
        ...newSubscription({
          providerSubscriptionId: randomUUID(),
          currentPeriodEnd: new Date('2026-09-01T00:00:01Z'),
        }),
      }),
    );
    await uow.run((tx) =>
      repository.insert(tx, {
        id: canceledId,
        ...newSubscription({ providerSubscriptionId: randomUUID(), status: 'canceled' }),
      }),
    );
    const active = await repository.listActive(now);
    const activeIds = active.map((row) => row.id);
    expect(activeIds).toContain(activeId);
    expect(activeIds).not.toContain(expiredId);
    expect(activeIds).not.toContain(canceledId);
  });
  it('hasEverHeldStatus finds a status regardless of the row’s current period', async () => {
    const id = randomUUID();
    await uow.run((tx) =>
      repository.insert(tx, {
        id,
        ...newSubscription({ providerSubscriptionId: randomUUID(), status: 'past_due' }),
      }),
    );
    await expect(repository.hasEverHeldStatus(owner, ['past_due', 'unpaid'])).resolves.toBe(true);
    await expect(repository.hasEverHeldStatus(owner, ['unpaid'])).resolves.toBe(false);
  });
  it('listByProviderCustomerId finds every row for that customer', async () => {
    const customerId = `cus_${randomUUID()}`;
    const id = randomUUID();
    await uow.run((tx) =>
      repository.insert(tx, {
        id,
        ...newSubscription({ providerSubscriptionId: randomUUID(), providerCustomerId: customerId }),
      }),
    );
    const rows = await repository.listByProviderCustomerId('stripe', customerId);
    expect(rows.map((row) => row.id)).toEqual([id]);
  });
  it('two concurrent upserts for the same provider subscription id: one wins, the other updates the same row', async () => {
    const providerSubscriptionId = randomUUID();
    const results = await Promise.allSettled([
      uow.run((tx) =>
        repository.upsertByProviderSubscriptionId(tx, {
          id: randomUUID(),
          ...newSubscription({ providerSubscriptionId }),
        }),
      ),
      uow.run((tx) =>
        repository.upsertByProviderSubscriptionId(tx, {
          id: randomUUID(),
          ...newSubscription({ providerSubscriptionId }),
        }),
      ),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    expect(fulfilled).toHaveLength(2);
    const rows = await repository.listByUserId(owner);
    const matching = rows.filter((row) => row.providerSubscriptionId === providerSubscriptionId);
    expect(matching).toHaveLength(1);
  });
});
