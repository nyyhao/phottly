import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider } from './ports';
export type GetAccountCreatedAtDeps = {
  readonly auth: AuthProvider;
};
export const makeGetAccountCreatedAt =
  (deps: GetAccountCreatedAtDeps) =>
  (userId: UserId): Promise<Date> =>
    deps.auth.getUserCreatedAt(userId);
