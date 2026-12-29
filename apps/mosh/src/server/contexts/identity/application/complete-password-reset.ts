import type { AuthProvider } from './ports';
export type CompletePasswordResetCommand = {
  readonly accessToken: string;
  readonly newPassword: string;
};
export type CompletePasswordResetDeps = {
  readonly auth: AuthProvider;
};
export const makeCompletePasswordReset =
  (deps: CompletePasswordResetDeps) =>
  (command: CompletePasswordResetCommand): Promise<void> =>
    deps.auth.updatePassword(command.accessToken, command.newPassword);
