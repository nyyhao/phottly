import type { Clock, IdGenerator, Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId } from '@/server/kernel/domain/brand';
import { applyMovementToBalance } from '../domain/balance';
import { invalidMovement } from '../domain/errors';
import type { Movement } from '../domain/movement';
import { creditsErrors } from './errors';
import type { LedgerEntry, LedgerRepository } from './ports';
export type ApplyMovementDeps = {
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export type Applier = {
  apply(tx: Transaction, movement: Movement): Promise<LedgerEntry>;
  applyClawback(tx: Transaction, movement: Movement): Promise<LedgerEntry | null>;
};
export const makeApplyMovement = (deps: ApplyMovementDeps): Applier => {
  const core = async (tx: Transaction, movement: Movement): Promise<LedgerEntry | null> => {
    const balance = await deps.ledger.lockBalance(tx, movement.userId);
    const existing = await deps.ledger.findByIdempotencyKey(tx, movement.idempotencyKey);
    if (existing) {
      const sameMovement =
        existing.userId === movement.userId &&
        existing.reason === movement.reason &&
        (movement.reason === 'billing_clawback' || existing.delta === movement.delta);
      if (!sameMovement) throw creditsErrors.idempotencyKeyConflict(movement.idempotencyKey);
      return existing;
    }
    const applied = applyMovementToBalance(balance, movement);
    if (applied === null) return null;
    const entry: LedgerEntry = {
      id: deps.ids.newId() as LedgerEntryId,
      userId: movement.userId,
      delta: applied.delta,
      balanceAfter: applied.balanceAfter,
      reason: movement.reason,
      reference: movement.reference,
      idempotencyKey: movement.idempotencyKey,
      note: applied.note,
      actorUserId: movement.actorUserId,
      createdAt: deps.clock.now(),
    };
    await deps.ledger.record(tx, entry);
    return entry;
  };
  return {
    apply: async (tx, movement) => {
      const entry = await core(tx, movement);
      if (!entry) throw invalidMovement('This movement produced no entry.', { reason: movement.reason });
      return entry;
    },
    applyClawback: (tx, movement) => core(tx, movement),
  };
};
