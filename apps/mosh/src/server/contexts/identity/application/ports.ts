import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Role } from '../domain/vocabulary';
export type AuthSession = {
  readonly userId: UserId;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: Date;
};
export type VerifiedSession = {
  readonly userId: UserId;
  readonly expiresAt: Date;
};
export type OAuthProvider = 'google' | 'apple';
export interface AuthProvider {
  verifySession(accessToken: string): Promise<VerifiedSession | null>;
  signInWithPassword(email: string, password: string): Promise<AuthSession>;
  signUpWithPassword(email: string, password: string): Promise<AuthSession>;
  signOut(accessToken: string): Promise<void>;
  refreshSession(refreshToken: string): Promise<AuthSession>;
  buildOAuthAuthorizeUrl(input: {
    readonly provider: OAuthProvider;
    readonly redirectTo: string;
    readonly codeChallenge: string | null;
  }): string;
  exchangeOAuthCode(code: string, codeVerifier: string | null): Promise<AuthSession>;
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  verifyRecoveryOtp(tokenHash: string): Promise<AuthSession>;
  updatePassword(accessToken: string, newPassword: string): Promise<void>;
  banUser(
    userId: UserId,
    options: {
      readonly permanent: boolean;
      readonly until: Date | null;
    },
  ): Promise<void>;
  unbanUser(userId: UserId): Promise<void>;
  deleteUser(userId: UserId): Promise<void>;
  getUserCreatedAt(userId: UserId): Promise<Date>;
  getUserEmail(userId: UserId): Promise<string | null>;
  getUserIdentity(userId: UserId): Promise<AuthUserIdentity>;
  findUserByEmail(email: string): Promise<{
    readonly userId: UserId;
  } | null>;
  searchUsersByEmail(
    query: string,
    limit: number,
  ): Promise<
    readonly {
      readonly userId: UserId;
    }[]
  >;
}
export type AuthUserIdentity = {
  readonly email: string | null;
  readonly displayName: string | null;
  readonly createdAt: Date;
};
export interface HumanVerification {
  verify(input: { readonly token: string | null; readonly remoteIp: string | null }): Promise<boolean>;
}
export interface RoleRepository {
  getRole(userId: UserId): Promise<Role>;
  setRole(tx: Transaction, userId: UserId, role: Role, grantedBy: UserId): Promise<void>;
}
export interface AccountStatusRepository {
  isActive(userId: UserId): Promise<boolean>;
}
export type SignupPolicy = {
  readonly emailSignupEnabled: boolean;
  readonly updatedAt: Date;
};
export interface SignupPolicyRepository {
  get(): Promise<SignupPolicy>;
  set(emailSignupEnabled: boolean): Promise<SignupPolicy>;
}
export interface DisposableDomainsRepository {
  isBlocked(domainHash: string): Promise<boolean>;
}
