export { makeBanAuthUser, type BanAuthUserDeps, type BanAuthUserOptions } from './application/ban-auth-user';
export {
  makeBeginOAuthSignIn,
  type BeginOAuthSignInCommand,
  type BeginOAuthSignInDeps,
} from './application/begin-oauth-sign-in';
export {
  makeCompleteOAuthSignIn,
  type CompleteOAuthSignInCommand,
  type CompleteOAuthSignInDeps,
} from './application/complete-oauth-sign-in';
export {
  makeCompletePasswordReset,
  type CompletePasswordResetCommand,
  type CompletePasswordResetDeps,
} from './application/complete-password-reset';
export { makeDeleteAuthUser, type DeleteAuthUserDeps } from './application/delete-auth-user';
export { makeFindAccountByEmail, type FindAccountByEmailDeps } from './application/find-account-by-email';
export { makeSearchAccountsByEmail, type SearchAccountsByEmailDeps } from './application/search-accounts-by-email';
export { identityErrors } from './application/errors';
export { makeGetAccountCreatedAt, type GetAccountCreatedAtDeps } from './application/get-account-created-at';
export { makeGetAccountEmail, type GetAccountEmailDeps } from './application/get-account-email';
export { makeGetIdentitySummary, type GetIdentitySummaryDeps } from './application/get-identity-summary';
export { makeGetRole, type GetRoleDeps } from './application/get-role';
export { makeGetSignupPolicy, type GetSignupPolicyDeps } from './application/get-signup-policy';
export type {
  AuthProvider,
  AuthSession,
  AuthUserIdentity,
  DisposableDomainsRepository,
  HumanVerification,
  OAuthProvider,
  RoleRepository,
  SignupPolicy,
  SignupPolicyRepository,
  VerifiedSession,
} from './application/ports';
export { makeRefreshSession, type RefreshSessionDeps } from './application/refresh-session';
export {
  makeRequestPasswordReset,
  type RequestPasswordResetCommand,
  type RequestPasswordResetDeps,
} from './application/request-password-reset';
export { makeResolveActor, type ResolveActorDeps, type SessionCredentials } from './application/resolve-actor';
export { makeSetRole, type SetRoleCommand, type SetRoleDeps } from './application/set-role';
export { makeSetSignupPolicy, type SetSignupPolicyDeps } from './application/set-signup-policy';
export {
  makeSignInWithPassword,
  type SignInWithPasswordCommand,
  type SignInWithPasswordDeps,
} from './application/sign-in-with-password';
export { makeSignOut, type SignOutDeps } from './application/sign-out';
export {
  makeSignUpWithPassword,
  type SignUpWithPasswordCommand,
  type SignUpWithPasswordDeps,
} from './application/sign-up-with-password';
export { makeUnbanAuthUser, type UnbanAuthUserDeps } from './application/unban-auth-user';
export {
  makeVerifyPasswordRecovery,
  type VerifyPasswordRecoveryDeps,
} from './application/verify-password-recovery';
export { makeVerifySession, type VerifySessionDeps } from './application/verify-session';
export { disposableEmail, humanVerificationFailed, signupDisabled } from './domain/errors';
export { DEFAULT_ROLE, ROLES, type Role } from './domain/vocabulary';
