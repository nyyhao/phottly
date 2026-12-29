import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeGrant } from './grant';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
function setup() {
  const ledger = inMemoryLedger();
  const grant = makeGrant({
    uow: immediateUnitOfWork(),
    ledger,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { grant, ledger };
}
describe('grant', () => {
  it('credits the balance from zero', async () => {
    const { grant, ledger } = setup();
    const result = await grant({
      userId: owner,
      amount: 5000,
      reason: 'subscription_grant',
      reference: { type: 'subscription_period', id: '2026-09' },
      idempotencyKey: 'sub:2026-09',
    });
    expect(result).toEqual({ entryId: expect.any(String), balance: 5000 });
    expect(await ledger.getBalance(owner)).toBe(5000);
  });
  it('is idempotent on its key', async () => {
    const { grant, ledger } = setup();
    const command = {
      userId: owner,
      amount: 100,
      reason: 'streak_reward' as const,
      reference: { type: 'streak_claim' as const, id: 'claim-1' },
      idempotencyKey: 'streak:claim-1',
    };
    const first = await grant(command);
    const retry = await grant(command);
    expect(retry).toEqual(first);
    expect(await ledger.getBalance(owner)).toBe(100);
  });
});
