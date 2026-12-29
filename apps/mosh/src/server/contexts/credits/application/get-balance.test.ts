import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { makeGetBalance } from './get-balance';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const adminId = '22222222-2222-4222-8222-222222222222' as UserId;
const stranger = '33333333-3333-4333-8333-333333333333' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const adminActor: Actor = { kind: 'user', userId: adminId, isAdmin: true };
const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
const tx = {} as Transaction;
async function setup() {
  const ledger = inMemoryLedger();
  await ledger.record(tx, {
    id: 'seed-1' as LedgerEntryId,
    userId: owner,
    delta: 250,
    balanceAfter: 250,
    reason: 'purchase',
    reference: { type: 'purchase', id: 'p-1' },
    idempotencyKey: 'seed-1',
    note: null,
    actorUserId: null,
    createdAt: new Date('2026-09-16T11:00:00Z'),
  });
  const getBalance = makeGetBalance({ ledgerQueries: ledger });
  return { getBalance };
}
describe('getBalance', () => {
  it("reads the caller's own balance", async () => {
    const { getBalance } = await setup();
    expect(await getBalance(ownerActor)).toBe(250);
  });
  it('reads any balance for an admin actor', async () => {
    const { getBalance } = await setup();
    expect(await getBalance(adminActor, owner)).toBe(250);
  });
  it('is 0 for an account with no ledger activity yet', async () => {
    const { getBalance } = await setup();
    expect(await getBalance(strangerActor)).toBe(0);
  });
  it("refuses a non-admin reading someone else's balance", async () => {
    const { getBalance } = await setup();
    await expect(getBalance(strangerActor, owner)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'credits.balance_forbidden',
    });
  });
  it('refuses a system actor', async () => {
    const { getBalance } = await setup();
    await expect(getBalance({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'credits.actor_not_user',
    });
  });
});
