import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { identityErrors } from './errors';
import type { AuthProvider } from './ports';
export type FindAccountByEmailDeps = {
  readonly auth: AuthProvider;
};
export const makeFindAccountByEmail =
  (deps: FindAccountByEmailDeps) =>
  async (actor: Actor, email: string): Promise<UserId | null> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw identityErrors.adminOnly();
    const match = await deps.auth.findUserByEmail(email.trim().toLowerCase());
    return match?.userId ?? null;
  };
