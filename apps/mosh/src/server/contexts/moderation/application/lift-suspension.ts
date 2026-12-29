import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { moderationErrors } from './errors';
import { makeRecordEvent } from './record-event';
import type { EventsRepository, IdentityBans, SuspensionsRepository } from './ports';
export type LiftSuspensionCommand = {
  readonly actor: Actor;
  readonly userId: UserId;
  readonly reason?: string;
};
export type LiftSuspensionDeps = {
  readonly uow: UnitOfWork;
  readonly suspensions: SuspensionsRepository;
  readonly events: EventsRepository;
  readonly identity: IdentityBans;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeLiftSuspension = (deps: LiftSuspensionDeps) => {
  const recordEvent = makeRecordEvent(deps);
  return async (command: LiftSuspensionCommand): Promise<void> => {
    if (command.actor.kind !== 'user' || !command.actor.isAdmin) throw moderationErrors.adminOnly();
    const reason = command.reason?.trim() || 'Ban lifted by admin';
    const now = deps.clock.now();
    await deps.identity.unbanAuthUser(command.userId);
    await deps.uow.run(async (tx) => {
      await deps.suspensions.liftActive(
        tx,
        command.userId,
        now,
        command.actor.kind === 'user' ? command.actor.userId : null,
      );
      await recordEvent(tx, {
        subjectUserId: command.userId,
        source: 'admin',
        category: 'admin_action',
        severity: 'low',
        action: 'unsuspended',
        reason,
      });
    });
  };
};
