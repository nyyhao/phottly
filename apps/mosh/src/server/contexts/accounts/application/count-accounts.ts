import type { Actor } from '@/server/kernel/application/ports';
import { accountsErrors } from './errors';
import type { ProfileRepository } from './ports';
export type CountAccountsDeps = {
  readonly profiles: ProfileRepository;
};
export const makeCountAccounts =
  (deps: CountAccountsDeps) =>
  async (actor: Actor): Promise<number> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw accountsErrors.adminRequired();
    return deps.profiles.count();
  };
