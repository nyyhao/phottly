import type { AuthProvider } from './ports';
export type RequestPasswordResetCommand = {
  readonly email: string;
  readonly redirectTo: string;
};
export type RequestPasswordResetDeps = {
  readonly auth: AuthProvider;
};
export const makeRequestPasswordReset =
  (deps: RequestPasswordResetDeps) =>
  (command: RequestPasswordResetCommand): Promise<void> =>
    deps.auth.requestPasswordReset(command.email, command.redirectTo);
