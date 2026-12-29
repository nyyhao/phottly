import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider } from './ports';
export type UnbanAuthUserDeps = {
  readonly auth: AuthProvider;
};
export const makeUnbanAuthUser =
  (deps: UnbanAuthUserDeps) =>
  (userId: UserId): Promise<void> =>
    deps.auth.unbanUser(userId);
