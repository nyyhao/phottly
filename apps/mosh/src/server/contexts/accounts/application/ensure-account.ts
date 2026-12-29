import type { Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { ProfileRepository } from './ports';
export type EnsureAccountDeps = {
  readonly uow: UnitOfWork;
  readonly profiles: ProfileRepository;
};
export const makeEnsureAccount =
  (deps: EnsureAccountDeps) =>
  async (userId: UserId, tx?: Transaction): Promise<void> => {
    const run = (t: Transaction) => deps.profiles.ensure(t, userId);
    if (tx) await run(tx);
    else await deps.uow.run(run);
  };
