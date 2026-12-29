import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider } from './ports';
export type GetAccountEmailDeps = {
  readonly auth: AuthProvider;
};
export const makeGetAccountEmail =
  (deps: GetAccountEmailDeps) =>
  (userId: UserId): Promise<string | null> =>
    deps.auth.getUserEmail(userId);
