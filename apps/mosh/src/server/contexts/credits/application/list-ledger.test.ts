import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { makeListLedger } from './list-ledger';
import { inMemoryLedger } from './testing/fakes';
import type { LedgerRepository } from './ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const adminId = '33333333-3333-4333-8333-333333333333' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
const adminActor: Actor = { kind: 'user', userId: adminId, isAdmin: true };
const tx = {} as Transaction;
let nextEntryId = 1;
async function seed(ledger: LedgerRepository, userId: UserId, key: string, at: string): Promise<void> {
  await ledger.record(tx, {
    id: `00000000-0000-7000-8000-${String(nextEntryId++).padStart(12, '0')}` as LedgerEntryId,
    userId,
    delta: 10,
    balanceAfter: 10,
    reason: 'purchase',
    reference: { type: 'purchase', id: key },
    idempotencyKey: key,
    note: null,
    actorUserId: null,
    createdAt: new Date(at),
  });
}
async function setup() {
  const ledger = inMemoryLedger();
  await seed(ledger, owner, 'owner-1', '2026-09-16T10:00:00Z');
  await seed(ledger, owner, 'owner-2', '2026-09-16T11:00:00Z');
  await seed(ledger, stranger, 'stranger-1', '2026-09-16T10:30:00Z');
  const listLedger = makeListLedger({ ledgerQueries: ledger });
  return { listLedger };
}
describe('listLedger', () => {
  it("lists the caller's own entries, newest first", async () => {
    const { listLedger } = await setup();
    const page = await listLedger(ownerActor, { limit: 10 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toEqual(['owner-2', 'owner-1']);
  });
  it('refuses a non-admin asking for another account', async () => {
    const { listLedger } = await setup();
    await expect(listLedger(ownerActor, { userId: stranger, limit: 10 })).rejects.toMatchObject({
      code: 'credits.balance_forbidden',
    });
  });
  it('lets a non-admin name their own userId explicitly, same as omitting it', async () => {
    const { listLedger } = await setup();
    const page = await listLedger(strangerActor, { userId: stranger, limit: 10 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toEqual(['stranger-1']);
  });
  it("reads any account's entries for an admin actor", async () => {
    const { listLedger } = await setup();
    const page = await listLedger(adminActor, { userId: stranger, limit: 10 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toEqual(['stranger-1']);
  });
  it('lists every account when an admin omits userId', async () => {
    const { listLedger } = await setup();
    const page = await listLedger(adminActor, { limit: 10 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toEqual(['owner-2', 'stranger-1', 'owner-1']);
  });
  it('pages by (created_at, id)', async () => {
    const { listLedger } = await setup();
    const page = await listLedger(ownerActor, { limit: 1 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toEqual(['owner-2']);
    expect(page.nextCursor).not.toBeNull();
    const next = await listLedger(ownerActor, { limit: 1, cursor: page.nextCursor! });
    expect(next.items.map((entry) => entry.idempotencyKey)).toEqual(['owner-1']);
    expect(next.nextCursor).toBeNull();
  });
});
