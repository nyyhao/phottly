import type { AuthProvider, AuthSession } from './ports';
export type CompleteOAuthSignInCommand = {
  readonly code: string;
  readonly codeVerifier: string | null;
};
export type CompleteOAuthSignInDeps = {
  readonly auth: AuthProvider;
};
export const makeCompleteOAuthSignIn =
  (deps: CompleteOAuthSignInDeps) =>
  (command: CompleteOAuthSignInCommand): Promise<AuthSession> =>
    deps.auth.exchangeOAuthCode(command.code, command.codeVerifier);
