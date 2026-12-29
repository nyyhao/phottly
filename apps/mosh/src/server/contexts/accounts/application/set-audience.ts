import type { Actor, Clock, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { Audience } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type { ProfileRepository } from './ports';
export type SetAudienceCommand = {
  readonly audience: Audience;
};
export type SetAudienceDeps = {
  readonly uow: UnitOfWork;
  readonly profiles: ProfileRepository;
  readonly clock: Clock;
};
export const makeSetAudience =
  (deps: SetAudienceDeps) =>
  async (actor: Actor, command: SetAudienceCommand, tx?: Transaction): Promise<void> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const run = (t: Transaction) => deps.profiles.setAudience(t, actor.userId, command.audience, deps.clock.now());
    if (tx) await run(tx);
    else await deps.uow.run(run);
  };
