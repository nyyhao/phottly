import type { AuthProvider, VerifiedSession } from './ports';
export type VerifySessionDeps = {
  readonly auth: AuthProvider;
};
export const makeVerifySession =
  (deps: VerifySessionDeps) =>
  (accessToken: string): Promise<VerifiedSession | null> =>
    deps.auth.verifySession(accessToken);
