import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { identityErrors } from './errors';
import type { AuthProvider } from './ports';
export type SearchAccountsByEmailDeps = {
  readonly auth: AuthProvider;
};
export const makeSearchAccountsByEmail =
  (deps: SearchAccountsByEmailDeps) =>
  async (actor: Actor, query: string, limit = 200): Promise<UserId[]> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw identityErrors.adminOnly();
    const matches = await deps.auth.searchUsersByEmail(query.trim().toLowerCase(), limit);
    return matches.map((match) => match.userId);
  };
