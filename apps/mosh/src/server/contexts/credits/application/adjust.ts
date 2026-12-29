import type { Actor, Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createMovement } from '../domain/movement';
import { makeApplyMovement } from './apply-movement';
import { creditsErrors } from './errors';
import type { LedgerRepository } from './ports';
import type { MovementResult } from './spend';
export type AdjustCommand = {
  readonly userId: UserId;
  readonly delta: number;
  readonly note: string;
  readonly idempotencyKey: string;
};
export type AdjustDeps = {
  readonly uow: UnitOfWork;
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeAdjust = (deps: AdjustDeps) => {
  const { apply } = makeApplyMovement(deps);
  return async (actor: Actor, command: AdjustCommand, tx?: Transaction): Promise<MovementResult> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw creditsErrors.adminRequired();
    const movement = createMovement({
      userId: command.userId,
      delta: command.delta,
      reason: 'admin_adjustment',
      reference: null,
      idempotencyKey: command.idempotencyKey,
      note: command.note,
      actorUserId: actor.userId,
    });
    const entry = tx ? await apply(tx, movement) : await deps.uow.run((t) => apply(t, movement));
    return { entryId: entry.id, balance: entry.balanceAfter };
  };
};
