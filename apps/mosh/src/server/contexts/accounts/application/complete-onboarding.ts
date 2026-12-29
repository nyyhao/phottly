import type { Actor, Clock, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { accountsErrors } from './errors';
import type { ProfileRepository } from './ports';
export type CompleteOnboardingDeps = {
  readonly uow: UnitOfWork;
  readonly profiles: ProfileRepository;
  readonly clock: Clock;
};
export const makeCompleteOnboarding =
  (deps: CompleteOnboardingDeps) =>
  async (actor: Actor, tx?: Transaction): Promise<Date> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const existing = await deps.profiles.get(actor.userId, tx);
    if (existing?.onboardedAt) return existing.onboardedAt;
    const onboardedAt = deps.clock.now();
    const run = (t: Transaction) => deps.profiles.setOnboardedAt(t, actor.userId, onboardedAt);
    if (tx) await run(tx);
    else await deps.uow.run(run);
    return onboardedAt;
  };
