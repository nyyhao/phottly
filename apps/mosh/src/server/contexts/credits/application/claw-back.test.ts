import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeClawBack } from './claw-back';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const tx = {} as Transaction;
function setup() {
  const ledger = inMemoryLedger();
  const clawBack = makeClawBack({
    uow: immediateUnitOfWork(),
    ledger,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { clawBack, ledger };
}
describe('clawBack', () => {
  it('takes back the full amount when the balance can cover it', async () => {
    const { clawBack, ledger } = setup();
    await ledger.record(tx, {
      id: 'seed-1' as LedgerEntryId,
      userId: owner,
      delta: 500,
      balanceAfter: 500,
      reason: 'purchase',
      reference: { type: 'purchase', id: 'p-1' },
      idempotencyKey: 'seed-1',
      note: null,
      actorUserId: null,
      createdAt: new Date('2026-09-16T11:00:00Z'),
    });
    const result = await clawBack({
      userId: owner,
      amount: 200,
      reference: { type: 'refund', id: 're-1' },
      idempotencyKey: 'refund:re-1:clawback',
      note: 'Stripe refund re-1',
    });
    expect(result).toEqual({ entryId: expect.any(String), balance: 300, clawedBack: 200 });
  });
  it('clamps to what is available rather than refusing, never below zero', async () => {
    const { clawBack, ledger } = setup();
    await ledger.record(tx, {
      id: 'seed-1' as LedgerEntryId,
      userId: owner,
      delta: 50,
      balanceAfter: 50,
      reason: 'purchase',
      reference: { type: 'purchase', id: 'p-1' },
      idempotencyKey: 'seed-1',
      note: null,
      actorUserId: null,
      createdAt: new Date('2026-09-16T11:00:00Z'),
    });
    const result = await clawBack({
      userId: owner,
      amount: 200,
      reference: { type: 'refund', id: 're-1' },
      idempotencyKey: 'refund:re-1:clawback',
    });
    expect(result).toEqual({ entryId: expect.any(String), balance: 0, clawedBack: 50 });
  });
  it('claws back nothing from an account already at zero, without an error', async () => {
    const { clawBack } = setup();
    const result = await clawBack({
      userId: owner,
      amount: 200,
      reference: { type: 'refund', id: 're-1' },
      idempotencyKey: 'refund:re-1:clawback',
    });
    expect(result).toEqual({ entryId: null, balance: 0, clawedBack: 0 });
  });
  it('is idempotent on its key', async () => {
    const { clawBack, ledger } = setup();
    await ledger.record(tx, {
      id: 'seed-1' as LedgerEntryId,
      userId: owner,
      delta: 500,
      balanceAfter: 500,
      reason: 'purchase',
      reference: { type: 'purchase', id: 'p-1' },
      idempotencyKey: 'seed-1',
      note: null,
      actorUserId: null,
      createdAt: new Date('2026-09-16T11:00:00Z'),
    });
    const command = {
      userId: owner,
      amount: 200,
      reference: { type: 'refund' as const, id: 're-1' },
      idempotencyKey: 'refund:re-1:clawback',
    };
    const first = await clawBack(command);
    const retry = await clawBack(command);
    expect(retry).toEqual(first);
  });
});
