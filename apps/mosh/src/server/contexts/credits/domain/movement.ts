import type { UserId } from '@/server/kernel/domain/brand';
import { invalidMovement } from './errors';
import { expectedSign, type LedgerReason, type LedgerReferenceType } from './vocabulary';
export type LedgerReference = {
  readonly type: LedgerReferenceType;
  readonly id: string;
};
export type Movement = {
  readonly userId: UserId;
  readonly delta: number;
  readonly reason: LedgerReason;
  readonly reference: LedgerReference | null;
  readonly idempotencyKey: string;
  readonly note: string | null;
  readonly actorUserId: UserId | null;
};
export function createMovement(input: Movement): Movement {
  if (!Number.isInteger(input.delta) || input.delta === 0) {
    throw invalidMovement('A movement must change the balance by a non-zero whole number of credits.', {
      delta: input.delta,
    });
  }
  const sign = expectedSign(input.reason);
  if (sign === 'negative' && input.delta > 0) {
    throw invalidMovement(`"${input.reason}" always debits the balance.`, {
      reason: input.reason,
      delta: input.delta,
    });
  }
  if (sign === 'positive' && input.delta < 0) {
    throw invalidMovement(`"${input.reason}" always credits the balance.`, {
      reason: input.reason,
      delta: input.delta,
    });
  }
  if (input.idempotencyKey.trim().length === 0) {
    throw invalidMovement('A movement needs an idempotency key.', { reason: input.reason });
  }
  if (input.reference !== null && input.reference.id.trim().length === 0) {
    throw invalidMovement('A reference needs an id.', { referenceType: input.reference.type });
  }
  const isAdminAdjustment = input.reason === 'admin_adjustment';
  if (isAdminAdjustment) {
    if (input.actorUserId === null) {
      throw invalidMovement('An admin adjustment records who made it.', { reason: input.reason });
    }
    if (input.note === null || input.note.trim().length === 0) {
      throw invalidMovement('An admin adjustment records why.', { reason: input.reason });
    }
  } else if (input.actorUserId !== null) {
    throw invalidMovement('Only an admin adjustment records an actor.', { reason: input.reason });
  }
  return { ...input };
}
