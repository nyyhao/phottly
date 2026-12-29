import type { AuthProvider, AuthSession } from './ports';
export type RefreshSessionDeps = {
  readonly auth: AuthProvider;
};
export const makeRefreshSession =
  (deps: RefreshSessionDeps) =>
  (refreshToken: string): Promise<AuthSession> =>
    deps.auth.refreshSession(refreshToken);
