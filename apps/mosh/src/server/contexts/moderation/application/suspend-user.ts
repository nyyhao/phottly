import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createSuspension, type Suspension } from '../domain/suspension';
import type { SuspensionKind } from '../domain/vocabulary';
import { moderationErrors } from './errors';
import { makeRecordEvent } from './record-event';
import type { EventsRepository, IdentityBans, SuspensionsRepository } from './ports';
export type SuspendUserCommand = {
  readonly actor: Actor;
  readonly userId: UserId;
  readonly kind: SuspensionKind;
  readonly reason: string;
  readonly promptExcerpt?: string | null;
  readonly days?: number;
};
export type SuspendUserDeps = {
  readonly uow: UnitOfWork;
  readonly suspensions: SuspensionsRepository;
  readonly events: EventsRepository;
  readonly identity: IdentityBans;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_SUSPENSION_DAYS = 30;
export const makeSuspendUser = (deps: SuspendUserDeps) => {
  const recordEvent = makeRecordEvent(deps);
  return async (command: SuspendUserCommand): Promise<Suspension> => {
    if (command.actor.kind !== 'user' || !command.actor.isAdmin) throw moderationErrors.adminOnly();
    const now = deps.clock.now();
    const permanent = command.kind === 'permanent';
    const endsAt = permanent ? null : new Date(now.getTime() + (command.days ?? DEFAULT_SUSPENSION_DAYS) * DAY_MS);
    const suspension = createSuspension({
      id: deps.ids.newId(),
      userId: command.userId,
      kind: command.kind,
      reason: command.reason,
      promptExcerpt: command.promptExcerpt ?? null,
      startsAt: now,
      endsAt,
      createdBy: command.actor.userId,
    });
    await deps.identity.banAuthUser(command.userId, { permanent, until: endsAt });
    await deps.uow.run(async (tx) => {
      await deps.suspensions.insert(tx, suspension);
      await recordEvent(tx, {
        subjectUserId: command.userId,
        source: 'admin',
        category: 'admin_action',
        severity: 'low',
        action: 'suspended',
        reason: command.reason,
      });
    });
    return suspension;
  };
};
