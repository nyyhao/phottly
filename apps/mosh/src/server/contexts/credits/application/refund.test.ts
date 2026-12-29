import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRefund } from './refund';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const tx = {} as Transaction;
function setup() {
  const ledger = inMemoryLedger();
  const refund = makeRefund({
    uow: immediateUnitOfWork(),
    ledger,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { refund, ledger };
}
describe('refund', () => {
  it('pays back credits for a run that did not deliver', async () => {
    const { refund, ledger } = setup();
    await ledger.record(tx, {
      id: 'seed-1' as LedgerEntryId,
      userId: owner,
      delta: -490,
      balanceAfter: 0,
      reason: 'generation_charge',
      reference: { type: 'run', id: 'run-1' },
      idempotencyKey: 'run:run-1:charge',
      note: null,
      actorUserId: null,
      createdAt: new Date('2026-09-16T11:00:00Z'),
    });
    const result = await refund({
      userId: owner,
      amount: 300,
      reason: 'generation_refund',
      reference: { type: 'run', id: 'run-1' },
      idempotencyKey: 'run:run-1:refund',
    });
    expect(result).toEqual({ entryId: expect.any(String), balance: 300 });
  });
  it('is idempotent on its key', async () => {
    const { refund } = setup();
    const command = {
      userId: owner,
      amount: 50,
      reason: 'report_refund' as const,
      reference: { type: 'report' as const, id: 'report-1' },
      idempotencyKey: 'report:report-1:refund',
    };
    const first = await refund(command);
    const retry = await refund(command);
    expect(retry).toEqual(first);
  });
});
