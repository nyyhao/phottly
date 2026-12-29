import type { AuthProvider } from './ports';
export type SignOutDeps = {
  readonly auth: AuthProvider;
};
export const makeSignOut =
  (deps: SignOutDeps) =>
  (accessToken: string): Promise<void> =>
    deps.auth.signOut(accessToken);
