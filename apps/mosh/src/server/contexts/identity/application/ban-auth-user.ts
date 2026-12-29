import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider } from './ports';
export type BanAuthUserOptions = {
  readonly permanent: boolean;
  readonly until: Date | null;
};
export type BanAuthUserDeps = {
  readonly auth: AuthProvider;
};
export const makeBanAuthUser =
  (deps: BanAuthUserDeps) =>
  (userId: UserId, options: BanAuthUserOptions): Promise<void> =>
    deps.auth.banUser(userId, options);
