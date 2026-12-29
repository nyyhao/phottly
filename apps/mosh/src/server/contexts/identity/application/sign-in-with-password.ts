import type { AuthProvider, AuthSession } from './ports';
export type SignInWithPasswordCommand = {
  readonly email: string;
  readonly password: string;
};
export type SignInWithPasswordDeps = {
  readonly auth: AuthProvider;
};
export const makeSignInWithPassword =
  (deps: SignInWithPasswordDeps) =>
  (command: SignInWithPasswordCommand): Promise<AuthSession> =>
    deps.auth.signInWithPassword(command.email, command.password);
