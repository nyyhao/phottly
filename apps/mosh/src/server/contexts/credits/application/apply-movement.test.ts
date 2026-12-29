import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, sequentialIds } from '@/server/kernel/testing/fakes';
import type { Movement } from '../domain/movement';
import { makeApplyMovement } from './apply-movement';
import { inMemoryLedger } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const tx = {} as Transaction;
function movement(overrides: Partial<Movement> = {}): Movement {
  return {
    userId: owner,
    delta: -100,
    reason: 'generation_charge',
    reference: { type: 'run', id: 'run-1' },
    idempotencyKey: 'run:run-1:charge',
    note: null,
    actorUserId: null,
    ...overrides,
  };
}
function setup() {
  const ledger = inMemoryLedger();
  const { apply, applyClawback } = makeApplyMovement({
    ledger,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { ledger, apply, applyClawback };
}
describe('applyMovement', () => {
  it('writes the entry with balance_after and updates the balance', async () => {
    const { ledger, apply } = setup();
    await apply(
      tx,
      movement({
        delta: 500,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'grant-1',
      }),
    );
    const entry = await apply(tx, movement({ delta: -100, idempotencyKey: 'charge-1' }));
    expect(entry).toMatchObject({ delta: -100, balanceAfter: 400 });
    expect(await ledger.getBalance(owner)).toBe(400);
  });
  it('creates the balance row at 0 the first time an account is touched', async () => {
    const { apply } = setup();
    await expect(
      apply(tx, movement({ delta: 100, reason: 'purchase', reference: { type: 'purchase', id: 'p-1' } })),
    ).resolves.toMatchObject({ balanceAfter: 100 });
  });
  it('refuses a movement that would take the balance below zero', async () => {
    const { apply } = setup();
    await expect(apply(tx, movement({ delta: -1 }))).rejects.toMatchObject({
      kind: 'payment_required',
      code: 'credits.insufficient',
    });
  });
  it('returns the existing entry unchanged for a retried key, without moving the balance again', async () => {
    const { ledger, apply } = setup();
    await apply(
      tx,
      movement({
        delta: 500,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'grant-1',
      }),
    );
    const first = await apply(tx, movement({ delta: -100, idempotencyKey: 'charge-1' }));
    const retry = await apply(tx, movement({ delta: -100, idempotencyKey: 'charge-1' }));
    expect(retry).toEqual(first);
    expect(await ledger.getBalance(owner)).toBe(400);
    expect(ledger.entries()).toHaveLength(2);
  });
  it('conflicts when the same key is reused for a different account', async () => {
    const { apply } = setup();
    await apply(
      tx,
      movement({
        delta: 500,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'k-1',
      }),
    );
    await expect(
      apply(
        tx,
        movement({
          userId: stranger,
          delta: 500,
          reason: 'purchase',
          reference: { type: 'purchase', id: 'p-2' },
          idempotencyKey: 'k-1',
        }),
      ),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'credits.idempotency_key_conflict' });
  });
  it('conflicts when the same key is reused for a different delta', async () => {
    const { apply } = setup();
    await apply(
      tx,
      movement({
        delta: 500,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'k-1',
      }),
    );
    await expect(
      apply(
        tx,
        movement({
          delta: 250,
          reason: 'purchase',
          reference: { type: 'purchase', id: 'p-2' },
          idempotencyKey: 'k-1',
        }),
      ),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'credits.idempotency_key_conflict' });
  });
  it('conflicts when the same key is reused for a different reason', async () => {
    const { apply } = setup();
    await apply(
      tx,
      movement({
        delta: 500,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'k-1',
      }),
    );
    await expect(
      apply(
        tx,
        movement({
          delta: 500,
          reason: 'subscription_grant',
          reference: { type: 'subscription_period', id: 'sp-1' },
          idempotencyKey: 'k-1',
        }),
      ),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'credits.idempotency_key_conflict' });
  });
  describe('billing_clawback', () => {
    it('clamps to what is available and records the shortfall', async () => {
      const { ledger, applyClawback } = setup();
      await ledger.record(tx, {
        id: 'seed-1' as LedgerEntryId,
        userId: owner,
        delta: 30,
        balanceAfter: 30,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'seed-1',
        note: null,
        actorUserId: null,
        createdAt: new Date('2026-09-16T11:00:00Z'),
      });
      const entry = await applyClawback(
        tx,
        movement({
          delta: -100,
          reason: 'billing_clawback',
          reference: { type: 'refund', id: 're-1' },
          idempotencyKey: 'clawback-1',
        }),
      );
      expect(entry).toMatchObject({
        delta: -30,
        balanceAfter: 0,
        note: expect.stringContaining('30 of the requested 100'),
      });
      expect(await ledger.getBalance(owner)).toBe(0);
    });
    it('returns null and writes nothing when the balance is already zero', async () => {
      const { ledger, applyClawback } = setup();
      const entry = await applyClawback(
        tx,
        movement({
          delta: -100,
          reason: 'billing_clawback',
          reference: { type: 'refund', id: 're-1' },
          idempotencyKey: 'clawback-1',
        }),
      );
      expect(entry).toBeNull();
      expect(ledger.entries()).toHaveLength(0);
      expect(await ledger.getBalance(owner)).toBe(0);
    });
    it('a retried key returns the same clamped entry, not a fresh clamp against the reduced balance', async () => {
      const { ledger, applyClawback } = setup();
      await ledger.record(tx, {
        id: 'seed-1' as LedgerEntryId,
        userId: owner,
        delta: 30,
        balanceAfter: 30,
        reason: 'purchase',
        reference: { type: 'purchase', id: 'p-1' },
        idempotencyKey: 'seed-1',
        note: null,
        actorUserId: null,
        createdAt: new Date('2026-09-16T11:00:00Z'),
      });
      const clawback = movement({
        delta: -100,
        reason: 'billing_clawback',
        reference: { type: 'refund', id: 're-1' },
        idempotencyKey: 'clawback-1',
      });
      const first = await applyClawback(tx, clawback);
      const retry = await applyClawback(tx, clawback);
      expect(retry).toEqual(first);
      expect(ledger.entries()).toHaveLength(2);
    });
  });
});
