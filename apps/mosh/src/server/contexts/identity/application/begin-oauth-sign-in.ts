import type { AuthProvider, OAuthProvider } from './ports';
export type BeginOAuthSignInCommand = {
  readonly provider: OAuthProvider;
  readonly redirectTo: string;
  readonly codeChallenge: string | null;
};
export type BeginOAuthSignInDeps = {
  readonly auth: AuthProvider;
};
export const makeBeginOAuthSignIn =
  (deps: BeginOAuthSignInDeps) =>
  (
    command: BeginOAuthSignInCommand,
  ): {
    readonly url: string;
  } => ({
    url: deps.auth.buildOAuthAuthorizeUrl(command),
  });
