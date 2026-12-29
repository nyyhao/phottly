import type { Actor, Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Suspension } from '../domain/suspension';
import { moderationErrors } from './errors';
import type { SuspensionsRepository } from './ports';
export type ModerationStatus = {
  readonly suspension: Suspension | null;
};
export type GetModerationStatusDeps = {
  readonly suspensions: SuspensionsRepository;
  readonly clock: Clock;
};
export const makeGetModerationStatus =
  (deps: GetModerationStatusDeps) =>
  async (actor: Actor, userId: UserId): Promise<ModerationStatus> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw moderationErrors.adminOnly();
    const suspension = await deps.suspensions.findActive(userId, deps.clock.now());
    return { suspension };
  };
