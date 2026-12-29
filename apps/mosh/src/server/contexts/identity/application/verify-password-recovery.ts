import type { AuthProvider, AuthSession } from './ports';
export type VerifyPasswordRecoveryDeps = {
  readonly auth: AuthProvider;
};
export const makeVerifyPasswordRecovery =
  (deps: VerifyPasswordRecoveryDeps) =>
  (tokenHash: string): Promise<AuthSession> =>
    deps.auth.verifyRecoveryOtp(tokenHash);
