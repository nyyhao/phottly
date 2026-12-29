import type { Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createMovement, type LedgerReference } from '../domain/movement';
import type { ChargeReason } from '../domain/vocabulary';
import { makeApplyMovement } from './apply-movement';
import type { LedgerRepository } from './ports';
export type SpendCommand = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reason: ChargeReason;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
};
export type MovementResult = {
  readonly entryId: LedgerEntryId;
  readonly balance: number;
};
export type SpendDeps = {
  readonly uow: UnitOfWork;
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeSpend = (deps: SpendDeps) => {
  const { apply } = makeApplyMovement(deps);
  return async (command: SpendCommand, tx?: Transaction): Promise<MovementResult> => {
    const movement = createMovement({
      userId: command.userId,
      delta: -command.amount,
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
