import type { Actor } from '@/server/kernel/application/ports';
import type { AccountStatusRepository, AuthProvider, RoleRepository } from './ports';
export type SessionCredentials = {
  readonly accessToken: string;
} | null;
export type ResolveActorDeps = {
  readonly auth: AuthProvider;
  readonly roles: RoleRepository;
  readonly accountStatus: AccountStatusRepository;
};
export const makeResolveActor =
  (deps: ResolveActorDeps) =>
  async (
    credentials: SessionCredentials,
  ): Promise<Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null> => {
    if (!credentials) return null;
    const session = await deps.auth.verifySession(credentials.accessToken);
    if (!session) return null;
    if (!(await deps.accountStatus.isActive(session.userId))) return null;
    const role = await deps.roles.getRole(session.userId);
    return { kind: 'user', userId: session.userId, isAdmin: role === 'admin' };
  };
