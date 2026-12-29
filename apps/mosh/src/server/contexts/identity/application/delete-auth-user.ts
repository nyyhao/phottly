import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider } from './ports';
export type DeleteAuthUserDeps = {
  readonly auth: AuthProvider;
};
export const makeDeleteAuthUser =
  (deps: DeleteAuthUserDeps) =>
  (userId: UserId): Promise<void> =>
    deps.auth.deleteUser(userId);
