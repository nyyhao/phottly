import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeSpend } from './spend';
import { inMemoryLedger } from './testing/fakes';
import type { LedgerRepository } from './ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const tx = {} as Transaction;
function seedBalance(ledger: LedgerRepository, amount: number): Promise<void> {
  return ledger.record(tx, {
    id: 'seed-1' as LedgerEntryId,
    userId: owner,
    delta: amount,
    balanceAfter: amount,
    reason: 'purchase',
    reference: { type: 'purchase', id: 'p-1' },
    idempotencyKey: 'seed-1',
    note: null,
    actorUserId: null,
    createdAt: new Date('2026-09-16T11:00:00Z'),
  });
}
function setup() {
  const ledger = inMemoryLedger();
  const uow = immediateUnitOfWork();
  const spend = makeSpend({ uow, ledger, clock: fixedClock('2026-09-16T12:00:00Z'), ids: sequentialIds() });
  return { spend, ledger, uow };
}
describe('spend', () => {
  it('debits the balance for a charge', async () => {
    const { spend, ledger } = setup();
    await seedBalance(ledger, 1000);
    const result = await spend({
      userId: owner,
      amount: 490,
      reason: 'generation_charge',
      reference: { type: 'run', id: 'run-1' },
      idempotencyKey: 'run:run-1:charge',
    });
    expect(result).toEqual({ entryId: expect.any(String), balance: 510 });
    expect(await ledger.getBalance(owner)).toBe(510);
  });
  it('throws credits.insufficient rather than overdraw', async () => {
    const { spend } = setup();
    await expect(
      spend({ userId: owner, amount: 100, reason: 'generation_charge', reference: null, idempotencyKey: 'k-1' }),
    ).rejects.toMatchObject({ kind: 'payment_required', code: 'credits.insufficient' });
  });
  it('opens its own transaction when none is given, and joins the caller’s otherwise', async () => {
    const { spend, uow, ledger } = setup();
    await seedBalance(ledger, 1000);
    await spend({
      userId: owner,
      amount: 10,
      reason: 'generation_charge',
      reference: null,
      idempotencyKey: 'k-1',
    });
    expect(uow.runs).toBe(1);
    await uow.run((joined) =>
      spend(
        { userId: owner, amount: 10, reason: 'generation_charge', reference: null, idempotencyKey: 'k-2' },
        joined,
      ),
    );
    expect(uow.runs).toBe(2);
  });
  it('is idempotent on its key', async () => {
    const { spend, ledger } = setup();
    await seedBalance(ledger, 1000);
    const command = {
      userId: owner,
      amount: 100,
      reason: 'generation_charge' as const,
      reference: null,
      idempotencyKey: 'k-1',
    };
    const first = await spend(command);
    const retry = await spend(command);
    expect(retry).toEqual(first);
    expect(await ledger.getBalance(owner)).toBe(900);
  });
});
