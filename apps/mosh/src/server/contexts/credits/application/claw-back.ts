import type { Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createMovement, type LedgerReference } from '../domain/movement';
import { makeApplyMovement } from './apply-movement';
import type { LedgerRepository } from './ports';
export type ClawBackCommand = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
  readonly note?: string | null;
};
export type ClawBackResult = {
  readonly entryId: LedgerEntryId | null;
  readonly balance: number;
  readonly clawedBack: number;
};
export type ClawBackDeps = {
  readonly uow: UnitOfWork;
  readonly ledger: LedgerRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeClawBack = (deps: ClawBackDeps) => {
  const { applyClawback } = makeApplyMovement(deps);
  return async (command: ClawBackCommand, tx?: Transaction): Promise<ClawBackResult> => {
    const movement = createMovement({
      userId: command.userId,
      delta: -command.amount,
      reason: 'billing_clawback',
      reference: command.reference,
      idempotencyKey: command.idempotencyKey,
      note: command.note ?? null,
      actorUserId: null,
    });
    const entry = tx ? await applyClawback(tx, movement) : await deps.uow.run((t) => applyClawback(t, movement));
    if (!entry) return { entryId: null, balance: 0, clawedBack: 0 };
    return { entryId: entry.id, balance: entry.balanceAfter, clawedBack: -entry.delta };
  };
};
