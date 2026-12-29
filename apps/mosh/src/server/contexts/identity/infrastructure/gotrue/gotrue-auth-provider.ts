import type { Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { identityErrors } from '../../application/errors';
import type { AuthProvider, AuthSession, OAuthProvider } from '../../application/ports';
import { verifySessionToken } from '../../application/session-token';
import { signServiceRoleToken } from './service-role-token';
export type FetchLike = typeof fetch;
export type GoTrueAuthProviderDeps = {
  readonly fetch: FetchLike;
  readonly baseUrl: string;
  readonly jwtSecret: string;
  readonly clock: Clock;
};
type GoTrueSessionResponse = {
  readonly id?: string;
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly expires_at?: number;
  readonly expires_in?: number;
  readonly user?: {
    readonly id?: string;
  };
};
type GoTrueAdminUserResponse = {
  readonly created_at?: string;
  readonly email?: string;
  readonly user_metadata?: {
    readonly full_name?: string;
    readonly name?: string;
  } | null;
};
type GoTrueErrorBody = {
  readonly msg?: string;
  readonly message?: string;
  readonly error_code?: string;
};
const PERMANENT_BAN_DURATION = '87600h';
export function createGoTrueAuthProvider(deps: GoTrueAuthProviderDeps): AuthProvider {
  async function post(path: string, body: unknown, accessToken?: string): Promise<Response> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    try {
      return await deps.fetch(`${deps.baseUrl}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    } catch (error) {
      throw identityErrors.authProviderUnavailable(error);
    }
  }
  async function put(path: string, body: unknown, accessToken: string): Promise<Response> {
    try {
      return await deps.fetch(`${deps.baseUrl}${path}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(body),
      });
    } catch (error) {
      throw identityErrors.authProviderUnavailable(error);
    }
  }
  async function del(path: string, accessToken: string): Promise<Response> {
    try {
      return await deps.fetch(`${deps.baseUrl}${path}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    } catch (error) {
      throw identityErrors.authProviderUnavailable(error);
    }
  }
  async function get(path: string, accessToken: string): Promise<Response> {
    try {
      return await deps.fetch(`${deps.baseUrl}${path}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    } catch (error) {
      throw identityErrors.authProviderUnavailable(error);
    }
  }
  async function adminUser(userId: string): Promise<GoTrueAdminUserResponse> {
    const response = await get(`/admin/users/${userId}`, adminToken());
    if (!response.ok) await refuseAdmin(response);
    return (await response.json().catch((error: unknown) => {
      throw identityErrors.authProviderUnavailable(error);
    })) as GoTrueAdminUserResponse;
  }
  function adminToken(): string {
    return signServiceRoleToken(deps.jwtSecret, deps.clock);
  }
  async function errorBody(response: Response): Promise<GoTrueErrorBody> {
    return (await response.json().catch(() => ({}))) as GoTrueErrorBody;
  }
  function errorMessageFrom(body: GoTrueErrorBody, status: number): string {
    return body.msg ?? body.message ?? `GoTrue responded ${status}`;
  }
  async function refuseCredentials(response: Response): Promise<never> {
    if (response.status === 429) throw identityErrors.rateLimited();
    const body = await errorBody(response);
    if (typeof body.message === 'string' && body.message.startsWith('signup_blocked_'))
      throw identityErrors.invalidCredentials();
    if (response.status >= 500)
      throw identityErrors.authProviderUnavailable(errorMessageFrom(body, response.status));
    throw identityErrors.invalidCredentials();
  }
  async function refuseToken(response: Response): Promise<never> {
    if (response.status === 429) throw identityErrors.rateLimited();
    if (response.status >= 500)
      throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
    throw identityErrors.tokenInvalid();
  }
  async function refuseRefresh(response: Response): Promise<never> {
    if (response.status === 429) throw identityErrors.rateLimited();
    if (response.status >= 500)
      throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
    throw identityErrors.sessionInvalid();
  }
  async function refuseAdmin(response: Response): Promise<never> {
    if (response.status === 404) throw identityErrors.userNotFound();
    throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
  }
  async function toSession(response: Response, registration = false): Promise<AuthSession> {
    const body = (await response.json().catch((error: unknown) => {
      throw identityErrors.authProviderUnavailable(error);
    })) as GoTrueSessionResponse;
    if (registration && body.id && !body.access_token && !body.refresh_token) throw identityErrors.confirmEmail();
    if (!body.access_token || !body.refresh_token || !body.user?.id) {
      throw identityErrors.authProviderUnavailable('GoTrue response was missing session fields');
    }
    const expiresAt =
      body.expires_at !== undefined
        ? new Date(body.expires_at * 1000)
        : new Date(deps.clock.now().getTime() + (body.expires_in ?? 3600) * 1000);
    return {
      userId: body.user.id as UserId,
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      expiresAt,
    };
  }
  function banDuration(options: { readonly permanent: boolean; readonly until: Date | null }): string {
    if (options.permanent || !options.until) return PERMANENT_BAN_DURATION;
    const hours = Math.max(1, Math.ceil((options.until.getTime() - deps.clock.now().getTime()) / 3600000));
    return `${hours}h`;
  }
  return {
    async verifySession(accessToken) {
      const claims = verifySessionToken(accessToken, deps.jwtSecret, deps.clock.now());
      return claims ? { userId: claims.userId, expiresAt: claims.expiresAt } : null;
    },
    async signInWithPassword(email, password) {
      const response = await post('/token?grant_type=password', { email, password });
      if (!response.ok) await refuseCredentials(response);
      return toSession(response);
    },
    async signUpWithPassword(email, password) {
      const response = await post('/signup', { email, password });
      if (!response.ok) await refuseCredentials(response);
      return toSession(response, true);
    },
    async signOut(accessToken) {
      const response = await post('/logout', { scope: 'local' }, accessToken);
      if (!response.ok)
        throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
    },
    async refreshSession(refreshToken) {
      const response = await post('/token?grant_type=refresh_token', { refresh_token: refreshToken });
      if (!response.ok) await refuseRefresh(response);
      return toSession(response);
    },
    buildOAuthAuthorizeUrl({
      provider,
      redirectTo,
      codeChallenge,
    }: {
      provider: OAuthProvider;
      redirectTo: string;
      codeChallenge: string | null;
    }) {
      const params = new URLSearchParams({ provider, redirect_to: redirectTo });
      if (codeChallenge) {
        params.set('code_challenge', codeChallenge);
        params.set('code_challenge_method', 's256');
      }
      return `${deps.baseUrl}/authorize?${params.toString()}`;
    },
    async exchangeOAuthCode(code, codeVerifier) {
      const response = await post('/token?grant_type=pkce', { auth_code: code, code_verifier: codeVerifier });
      if (!response.ok) await refuseToken(response);
      return toSession(response);
    },
    async requestPasswordReset(email, redirectTo) {
      const response = await post(`/recover?redirect_to=${encodeURIComponent(redirectTo)}`, { email });
      if (!response.ok)
        throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
    },
    async verifyRecoveryOtp(tokenHash) {
      const response = await post('/verify', { type: 'recovery', token_hash: tokenHash });
      if (!response.ok) await refuseToken(response);
      return toSession(response);
    },
    async updatePassword(accessToken, newPassword) {
      const response = await put('/user', { password: newPassword }, accessToken);
      if (!response.ok)
        throw identityErrors.authProviderUnavailable(errorMessageFrom(await errorBody(response), response.status));
    },
    async banUser(userId, options) {
      const response = await put(`/admin/users/${userId}`, { ban_duration: banDuration(options) }, adminToken());
      if (!response.ok) await refuseAdmin(response);
    },
    async unbanUser(userId) {
      const response = await put(`/admin/users/${userId}`, { ban_duration: 'none' }, adminToken());
      if (!response.ok) await refuseAdmin(response);
    },
    async deleteUser(userId) {
      const response = await del(`/admin/users/${userId}`, adminToken());
      if (!response.ok) await refuseAdmin(response);
    },
    async getUserCreatedAt(userId) {
      const body = await adminUser(userId);
      if (!body.created_at) throw identityErrors.authProviderUnavailable('GoTrue response was missing created_at');
      return new Date(body.created_at);
    },
    async getUserEmail(userId) {
      const body = await adminUser(userId);
      return body.email ?? null;
    },
    async getUserIdentity(userId) {
      const body = await adminUser(userId);
      if (!body.created_at) throw identityErrors.authProviderUnavailable('GoTrue response was missing created_at');
      return {
        email: body.email ?? null,
        displayName: body.user_metadata?.full_name ?? body.user_metadata?.name ?? null,
        createdAt: new Date(body.created_at),
      };
    },
    async findUserByEmail(email) {
      const response = await get(`/admin/users?filter=${encodeURIComponent(email)}&per_page=50`, adminToken());
      if (!response.ok) await refuseAdmin(response);
      const body = (await response.json().catch((error: unknown) => {
        throw identityErrors.authProviderUnavailable(error);
      })) as {
        readonly users?: {
          readonly id?: string;
          readonly email?: string;
        }[];
      };
      const match = (body.users ?? []).find(
        (user) => user.email?.toLowerCase() === email.toLowerCase() && user.id,
      );
      return match?.id ? { userId: match.id as UserId } : null;
    },
    async searchUsersByEmail(query, limit) {
      const perPage = Math.min(Math.max(limit, 1), 200);
      const response = await get(
        `/admin/users?filter=${encodeURIComponent(query)}&per_page=${perPage}`,
        adminToken(),
      );
      if (!response.ok) await refuseAdmin(response);
      const body = (await response.json().catch((error: unknown) => {
        throw identityErrors.authProviderUnavailable(error);
      })) as {
        readonly users?: {
          readonly id?: string;
        }[];
      };
      return (body.users ?? [])
        .filter(
          (
            user,
          ): user is {
            readonly id: string;
          } => typeof user.id === 'string',
        )
        .slice(0, limit)
        .map((user) => ({ userId: user.id as UserId }));
    },
  };
}
