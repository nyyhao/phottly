import type { Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createMovement, type LedgerReference } from '../domain/movement';
import type { GrantReason } from '../domain/vocabulary';
import { makeApplyMovement } from './apply-movement';
import type { LedgerRepository } from './ports';
import type { MovementResult } from './spend';
export type GrantCommand = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reason: GrantReason;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
};
export type GrantDeps = {
  readonly uow: UnitOfWork;
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeGrant = (deps: GrantDeps) => {
  const { apply } = makeApplyMovement(deps);
  return async (command: GrantCommand, tx?: Transaction): Promise<MovementResult> => {
    const movement = createMovement({
      userId: command.userId,
      delta: command.amount,
      reason: command.reason,
      reference: command.reference,
      idempotencyKey: command.idempotencyKey,
      note: null,
      actorUserId: null,
    });
    const entry = tx ? await apply(tx, movement) : await deps.uow.run((t) => apply(t, movement));
    return { entryId: entry.id, balance: entry.balanceAfter };
  };
};
