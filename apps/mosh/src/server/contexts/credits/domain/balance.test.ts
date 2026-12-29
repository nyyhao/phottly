import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { isAppError } from '@/server/kernel/domain/errors';
import { applyMovementToBalance } from './balance';
import { createMovement, type Movement } from './movement';
import { LEDGER_REASONS, type LedgerReason } from './vocabulary';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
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
describe('applyMovementToBalance', () => {
  it('adds a grant to the balance', () => {
    expect(
      applyMovementToBalance(
        100,
        movement({ delta: 50, reason: 'purchase', reference: { type: 'purchase', id: 'p-1' } }),
      ),
    ).toEqual({ delta: 50, balanceAfter: 150, note: null });
  });
  it('subtracts a charge down to exactly zero', () => {
    expect(applyMovementToBalance(100, movement({ delta: -100 }))).toEqual({
      delta: -100,
      balanceAfter: 0,
      note: null,
    });
  });
  it('refuses a charge that would go negative', () => {
    expect(() => applyMovementToBalance(50, movement({ delta: -100 }))).toThrow(
      expect.objectContaining({ code: 'credits.insufficient' }),
    );
  });
  it('refuses an admin debit that would go negative (adjustments are not exempt)', () => {
    const debit = movement({
      delta: -100,
      reason: 'admin_adjustment',
      reference: null,
      actorUserId: owner,
      note: 'correction',
    });
    expect(() => applyMovementToBalance(50, debit)).toThrow(
      expect.objectContaining({ code: 'credits.insufficient' }),
    );
  });
  it('clamps a clawback to what is available and notes the shortfall', () => {
    const clawback = movement({
      delta: -100,
      reason: 'billing_clawback',
      reference: { type: 'refund', id: 're-1' },
    });
    const applied = applyMovementToBalance(30, clawback);
    expect(applied).toEqual({
      delta: -30,
      balanceAfter: 0,
      note: expect.stringContaining('30 of the requested 100'),
    });
  });
  it('keeps a caller-supplied note alongside the clamp note', () => {
    const clawback = movement({
      delta: -100,
      reason: 'billing_clawback',
      reference: { type: 'refund', id: 're-1' },
      note: 'Stripe refund re_123',
    });
    const applied = applyMovementToBalance(30, clawback);
    expect(applied?.note).toBe(
      'Stripe refund re_123 — Clawback clamped: 30 of the requested 100 credits were available; 70 written off.',
    );
  });
  it('does not clamp a clawback the balance can fully cover', () => {
    const clawback = movement({
      delta: -30,
      reason: 'billing_clawback',
      reference: { type: 'refund', id: 're-1' },
    });
    expect(applyMovementToBalance(100, clawback)).toEqual({ delta: -30, balanceAfter: 70, note: null });
  });
  it('claws back nothing, and writes no entry, when the balance is already zero', () => {
    const clawback = movement({
      delta: -100,
      reason: 'billing_clawback',
      reference: { type: 'refund', id: 're-1' },
    });
    expect(applyMovementToBalance(0, clawback)).toBeNull();
  });
});
describe('applyMovementToBalance property: balance = sum(delta), never negative', () => {
  function mulberry32(seed: number): () => number {
    let state = seed;
    return () => {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const nonAdjustmentReasons = LEDGER_REASONS.filter(
    (reason): reason is Exclude<LedgerReason, 'admin_adjustment'> => reason !== 'admin_adjustment',
  );
  function randomMovement(random: () => number, sequence: number): Movement {
    const reason = nonAdjustmentReasons[Math.floor(random() * nonAdjustmentReasons.length)]!;
    const amount = 1 + Math.floor(random() * 200);
    const sign = reason === 'generation_charge' || reason === 'billing_clawback' ? -1 : 1;
    return createMovement({
      userId: owner,
      delta: sign * amount,
      reason,
      reference: { type: 'run', id: `seq-${sequence}` },
      idempotencyKey: `seq-${sequence}`,
      note: null,
      actorUserId: null,
    });
  }
  for (let seed = 1; seed <= 20; seed += 1) {
    it(`holds for random sequence #${seed}`, () => {
      const random = mulberry32(seed);
      let balance = 0;
      let sumOfAppliedDeltas = 0;
      for (let sequence = 0; sequence < 200; sequence += 1) {
        const movementAttempt = randomMovement(random, sequence);
        let applied;
        try {
          applied = applyMovementToBalance(balance, movementAttempt);
        } catch (error) {
          expect(isAppError(error) && error.code).toBe('credits.insufficient');
          expect(movementAttempt.delta).toBeLessThan(0);
          continue;
        }
        if (applied === null) {
          expect(balance).toBe(0);
          continue;
        }
        balance = applied.balanceAfter;
        sumOfAppliedDeltas += applied.delta;
        expect(balance).toBe(sumOfAppliedDeltas);
        expect(balance).toBeGreaterThanOrEqual(0);
      }
    });
  }
});
