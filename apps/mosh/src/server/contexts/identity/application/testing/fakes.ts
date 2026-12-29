import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { DEFAULT_ROLE, type Role } from '../../domain/vocabulary';
import { identityErrors } from '../errors';
import type {
  AuthProvider,
  AuthSession,
  DisposableDomainsRepository,
  HumanVerification,
  OAuthProvider,
  RoleRepository,
  SignupPolicy,
  SignupPolicyRepository,
  VerifiedSession,
} from '../ports';
export type FakeAuthProviderState = {
  readonly sessions: Map<string, VerifiedSession>;
  readonly refreshTokens: Map<string, UserId>;
  readonly banned: Array<{
    userId: UserId;
    permanent: boolean;
    until: Date | null;
  }>;
  readonly unbanned: UserId[];
  readonly deleted: UserId[];
  readonly passwordResetsRequested: Array<{
    email: string;
    redirectTo: string;
  }>;
  readonly passwordsUpdated: Array<{
    accessToken: string;
    newPassword: string;
  }>;
  readonly createdAt: Map<UserId, Date>;
  readonly emails: Map<UserId, string>;
  readonly displayNames: Map<UserId, string>;
};
export function fakeAuthProvider(): AuthProvider & FakeAuthProviderState {
  const sessions = new Map<string, VerifiedSession>();
  const refreshTokens = new Map<string, UserId>();
  const banned: FakeAuthProviderState['banned'] = [];
  const unbanned: UserId[] = [];
  const deleted: UserId[] = [];
  const passwordResetsRequested: FakeAuthProviderState['passwordResetsRequested'] = [];
  const passwordsUpdated: FakeAuthProviderState['passwordsUpdated'] = [];
  const createdAt = new Map<UserId, Date>();
  const emails = new Map<UserId, string>();
  const displayNames = new Map<UserId, string>();
  let issuedCount = 0;
  function issue(userId: UserId): AuthSession {
    issuedCount += 1;
    const result: AuthSession = {
      userId,
      accessToken: `token-${userId}-${issuedCount}`,
      refreshToken: `refresh-${userId}-${issuedCount}`,
      expiresAt: new Date(Date.now() + 3600000),
    };
    sessions.set(result.accessToken, { userId, expiresAt: result.expiresAt });
    refreshTokens.set(result.refreshToken, userId);
    return result;
  }
  return {
    sessions,
    refreshTokens,
    banned,
    unbanned,
    deleted,
    passwordResetsRequested,
    passwordsUpdated,
    createdAt,
    emails,
    displayNames,
    verifySession: async (accessToken) => sessions.get(accessToken) ?? null,
    signInWithPassword: async (email) => issue(`user-${email}` as UserId),
    signUpWithPassword: async (email) => issue(`user-${email}` as UserId),
    signOut: async (accessToken) => {
      sessions.delete(accessToken);
    },
    refreshSession: async (refreshToken) => {
      const userId = refreshTokens.get(refreshToken);
      if (!userId) throw identityErrors.sessionInvalid();
      refreshTokens.delete(refreshToken);
      return issue(userId);
    },
    buildOAuthAuthorizeUrl: (input: {
      provider: OAuthProvider;
      redirectTo: string;
      codeChallenge: string | null;
    }) =>
      `https://gotrue.example/authorize?provider=${input.provider}&redirect_to=${encodeURIComponent(input.redirectTo)}`,
    exchangeOAuthCode: async (code) => issue(`oauth-${code}` as UserId),
    requestPasswordReset: async (email, redirectTo) => {
      passwordResetsRequested.push({ email, redirectTo });
    },
    verifyRecoveryOtp: async (tokenHash) => issue(`recovery-${tokenHash}` as UserId),
    updatePassword: async (accessToken, newPassword) => {
      passwordsUpdated.push({ accessToken, newPassword });
    },
    banUser: async (userId, options) => {
      banned.push({ userId, ...options });
    },
    unbanUser: async (userId) => {
      unbanned.push(userId);
    },
    deleteUser: async (userId) => {
      deleted.push(userId);
    },
    getUserCreatedAt: async (userId) => createdAt.get(userId) ?? new Date(0),
    getUserEmail: async (userId) => emails.get(userId) ?? null,
    findUserByEmail: async (email) => {
      for (const [userId, stored] of emails) {
        if (stored.toLowerCase() === email.toLowerCase()) return { userId };
      }
      return null;
    },
    searchUsersByEmail: async (query, limit) => {
      const hits: {
        userId: UserId;
      }[] = [];
      for (const [userId, stored] of emails) {
        if (stored.toLowerCase().includes(query.toLowerCase())) hits.push({ userId });
      }
      return hits.slice(0, limit);
    },
    getUserIdentity: async (userId) => ({
      email: emails.get(userId) ?? null,
      displayName: displayNames.get(userId) ?? null,
      createdAt: createdAt.get(userId) ?? new Date(0),
    }),
  };
}
export function unavailableAuthProvider(): AuthProvider {
  const fail = async (): Promise<never> => {
    throw new Error('GoTrue unreachable');
  };
  return {
    verifySession: fail,
    signInWithPassword: fail,
    signUpWithPassword: fail,
    signOut: fail,
    refreshSession: fail,
    buildOAuthAuthorizeUrl: () => {
      throw new Error('GoTrue unreachable');
    },
    exchangeOAuthCode: fail,
    requestPasswordReset: fail,
    verifyRecoveryOtp: fail,
    updatePassword: fail,
    banUser: fail,
    unbanUser: fail,
    deleteUser: fail,
    getUserCreatedAt: fail,
    getUserEmail: fail,
    findUserByEmail: fail,
    searchUsersByEmail: fail,
    getUserIdentity: fail,
  };
}
export function fakeHumanVerification(verified = true): HumanVerification & {
  calls: Array<{
    token: string | null;
    remoteIp: string | null;
  }>;
} {
  const calls: Array<{
    token: string | null;
    remoteIp: string | null;
  }> = [];
  return {
    calls,
    verify: async (input) => {
      calls.push(input);
      return verified;
    },
  };
}
export function unconfiguredHumanVerification(): HumanVerification {
  return { verify: async () => false };
}
export function inMemoryAccountStatus() {
  const inactive = new Set<UserId>();
  let calls = 0;
  return {
    isActive: async (userId: UserId) => {
      calls += 1;
      return !inactive.has(userId);
    },
    deactivate: (userId: UserId) => inactive.add(userId),
    activate: (userId: UserId) => inactive.delete(userId),
    calls: () => calls,
  };
}
export function inMemoryRoles(): RoleRepository & {
  all(): ReadonlyMap<UserId, Role>;
} {
  const rows = new Map<UserId, Role>();
  return {
    all: () => rows,
    getRole: async (userId) => rows.get(userId) ?? DEFAULT_ROLE,
    setRole: async (_tx: Transaction, userId, role) => {
      if (role === DEFAULT_ROLE) rows.delete(userId);
      else rows.set(userId, role);
    },
  };
}
export function inMemorySignupPolicy(emailSignupEnabled = false): SignupPolicyRepository {
  let policy: SignupPolicy = { emailSignupEnabled, updatedAt: new Date() };
  return {
    get: async () => policy,
    set: async (enabled) => {
      policy = { emailSignupEnabled: enabled, updatedAt: new Date() };
      return policy;
    },
  };
}
export function inMemoryDisposableDomains(blockedHashes: readonly string[] = []): DisposableDomainsRepository {
  const blocked = new Set(blockedHashes);
  return { isBlocked: async (domainHash) => blocked.has(domainHash) };
}
