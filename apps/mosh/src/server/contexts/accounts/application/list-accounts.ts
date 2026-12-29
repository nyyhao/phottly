import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import { accountsErrors } from './errors';
import type { ProfileRecord, ProfileRepository } from './ports';
export type ListAccountsQuery = {
  readonly cursor?: string;
  readonly limit: number;
};
export type ListAccountsDeps = {
  readonly profiles: ProfileRepository;
};
export const makeListAccounts =
  (deps: ListAccountsDeps) =>
  async (actor: Actor, query: ListAccountsQuery): Promise<Page<ProfileRecord>> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw accountsErrors.adminRequired();
    return deps.profiles.list(query);
  };
