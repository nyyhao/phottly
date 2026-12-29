import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthProvider, AuthUserIdentity } from './ports';
export type GetIdentitySummaryDeps = {
  readonly auth: AuthProvider;
};
export const makeGetIdentitySummary =
  (deps: GetIdentitySummaryDeps) =>
  (userId: UserId): Promise<AuthUserIdentity> =>
    deps.auth.getUserIdentity(userId);
