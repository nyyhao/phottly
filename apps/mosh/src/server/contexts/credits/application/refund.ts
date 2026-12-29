import type { Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createMovement, type LedgerReference } from '../domain/movement';
import type { RefundReason } from '../domain/vocabulary';
import { makeApplyMovement } from './apply-movement';
import type { LedgerRepository } from './ports';
import type { MovementResult } from './spend';
export type RefundCommand = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reason: RefundReason;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
};
export type RefundDeps = {
  readonly uow: UnitOfWork;
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRefund = (deps: RefundDeps) => {
  const { apply } = makeApplyMovement(deps);
  return async (command: RefundCommand, tx?: Transaction): Promise<MovementResult> => {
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
