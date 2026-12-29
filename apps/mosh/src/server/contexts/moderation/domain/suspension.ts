import type { UserId } from '@/server/kernel/domain/brand';
import { moderationDomainErrors } from './errors';
import type { SuspensionKind } from './vocabulary';
export type Suspension = {
  readonly id: string;
  readonly userId: UserId;
  readonly kind: SuspensionKind;
  readonly reason: string;
  readonly promptExcerpt: string | null;
  readonly startsAt: Date;
  readonly endsAt: Date | null;
  readonly liftedAt: Date | null;
  readonly liftedBy: UserId | null;
  readonly createdBy: UserId | null;
  readonly createdAt: Date;
};
export type CreateSuspensionInput = {
  readonly id: string;
  readonly userId: UserId;
  readonly kind: SuspensionKind;
  readonly reason: string;
  readonly promptExcerpt: string | null;
  readonly startsAt: Date;
  readonly endsAt: Date | null;
  readonly createdBy: UserId | null;
};
export function createSuspension(input: CreateSuspensionInput): Suspension {
  if (input.kind === 'permanent' && input.endsAt !== null) {
    throw moderationDomainErrors.invalidSuspensionWindow('A permanent suspension has no end date.', {
      endsAt: input.endsAt,
    });
  }
  if (input.kind === 'temporary' && input.endsAt === null) {
    throw moderationDomainErrors.invalidSuspensionWindow('A temporary suspension needs an end date.');
  }
  if (input.endsAt !== null && input.endsAt <= input.startsAt) {
    throw moderationDomainErrors.invalidSuspensionWindow('A suspension must end after it starts.', {
      startsAt: input.startsAt,
      endsAt: input.endsAt,
    });
  }
  if (input.reason.trim().length === 0) {
    throw moderationDomainErrors.invalidSuspensionWindow('A suspension needs a reason.');
  }
  return {
    id: input.id,
    userId: input.userId,
    kind: input.kind,
    reason: input.reason,
    promptExcerpt: input.promptExcerpt,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    liftedAt: null,
    liftedBy: null,
    createdBy: input.createdBy,
    createdAt: input.startsAt,
  };
}
export function isSuspensionActive(suspension: Pick<Suspension, 'liftedAt' | 'endsAt'>, now: Date): boolean {
  return suspension.liftedAt === null && (suspension.endsAt === null || suspension.endsAt > now);
}
