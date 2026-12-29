import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeAdjust } from './adjust';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const adminId = '22222222-2222-4222-8222-222222222222' as UserId;
const admin: Actor = { kind: 'user', userId: adminId, isAdmin: true };
const member: Actor = { kind: 'user', userId: adminId, isAdmin: false };
function setup() {
  const ledger = inMemoryLedger();
  const adjust = makeAdjust({
    uow: immediateUnitOfWork(),
    ledger,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { adjust, ledger };
}
describe('adjust', () => {
  it('records the admin actor and the note, in either direction', async () => {
    const { adjust, ledger } = setup();
    await adjust(admin, { userId: owner, delta: 100, note: 'goodwill credit', idempotencyKey: 'adj-1' });
    expect(await ledger.getBalance(owner)).toBe(100);
    await adjust(admin, {
      userId: owner,
      delta: -40,
      note: 'reversed part of the goodwill credit',
      idempotencyKey: 'adj-2',
    });
    expect(await ledger.getBalance(owner)).toBe(60);
    expect(ledger.entries()).toEqual([
      expect.objectContaining({ delta: 100, actorUserId: adminId, note: 'goodwill credit' }),
      expect.objectContaining({ delta: -40, actorUserId: adminId, note: 'reversed part of the goodwill credit' }),
    ]);
  });
  it('refuses a non-admin actor before touching the ledger', async () => {
    const { adjust, ledger } = setup();
    await expect(
      adjust(member, { userId: owner, delta: 100, note: 'nope', idempotencyKey: 'adj-1' }),
    ).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'credits.admin_required',
    });
    expect(ledger.entries()).toHaveLength(0);
  });
  it('refuses a system actor', async () => {
    const { adjust } = setup();
    await expect(
      adjust(
        { kind: 'system', name: 'etl' },
        { userId: owner, delta: 100, note: 'nope', idempotencyKey: 'adj-1' },
      ),
    ).rejects.toMatchObject({ code: 'credits.admin_required' });
  });
  it('requires a note (the domain rule, surfaced through the use case)', async () => {
    const { adjust } = setup();
    await expect(
      adjust(admin, { userId: owner, delta: 100, note: '', idempotencyKey: 'adj-1' }),
    ).rejects.toMatchObject({
      code: 'credits.invalid_movement',
    });
  });
  it('refuses an adjustment that would take the balance below zero', async () => {
    const { adjust } = setup();
    await expect(
      adjust(admin, { userId: owner, delta: -10, note: 'oops', idempotencyKey: 'adj-1' }),
    ).rejects.toMatchObject({
      code: 'credits.insufficient',
    });
  });
});
