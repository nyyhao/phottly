import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { createGoTrueAuthProvider } from './gotrue-auth-provider';
const SECRET = 'test-secret-at-least-32-characters-long';
const NOW = new Date('2026-01-01T00:00:00Z');
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const sessionBody = (userId: string) => ({
  access_token: `access-${userId}`,
  refresh_token: `refresh-${userId}`,
  expires_in: 3600,
  user: { id: userId },
});
function build(fetchImpl: ReturnType<typeof vi.fn>) {
  return createGoTrueAuthProvider({
    fetch: fetchImpl as never,
    baseUrl: 'http://gotrue.test',
    jwtSecret: SECRET,
    clock: fixedClock(NOW),
  });
}
function lastRequest(fetchImpl: ReturnType<typeof vi.fn>): {
  url: string;
  init: RequestInit;
} {
  const [url, init] = fetchImpl.mock.calls.at(-1) as [string, RequestInit];
  return { url, init };
}
describe('createGoTrueAuthProvider: verifySession', () => {
  function sign(payload: Record<string, unknown>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', SECRET).update(`${header}.${body}`).digest('base64url');
    return `${header}.${body}.${signature}`;
  }
  it('verifies locally without any network call', async () => {
    const fetchImpl = vi.fn();
    const provider = build(fetchImpl);
    const token = sign({ sub: 'user-1', aud: 'authenticated', exp: Math.floor(NOW.getTime() / 1000) + 3600 });
    expect(await provider.verifySession(token)).toMatchObject({ userId: 'user-1' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('returns null for an invalid token', async () => {
    const provider = build(vi.fn());
    expect(await provider.verifySession('not-a-jwt')).toBeNull();
  });
});
describe('createGoTrueAuthProvider: signInWithPassword', () => {
  it('posts to the password grant and returns the session', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(sessionBody('user-1')));
    const provider = build(fetchImpl);
    const session = await provider.signInWithPassword('a@example.com', 'secret');
    expect(session).toMatchObject({ userId: 'user-1', accessToken: 'access-user-1' });
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/token?grant_type=password');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@example.com', password: 'secret' });
  });
  it('maps a 400 to invalidCredentials', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ code: 400, error_code: 'invalid_credentials', msg: 'nope' }, 400));
    const provider = build(fetchImpl);
    await expect(provider.signInWithPassword('a@example.com', 'wrong')).rejects.toMatchObject({
      code: 'identity.invalid_credentials',
    });
  });
  it('maps a 429 to rateLimited', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, 429));
    const provider = build(fetchImpl);
    await expect(provider.signInWithPassword('a@example.com', 'x')).rejects.toMatchObject({
      code: 'identity.rate_limited',
    });
  });
  it('maps a 5xx to authProviderUnavailable', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ msg: 'db down' }, 503));
    const provider = build(fetchImpl);
    await expect(provider.signInWithPassword('a@example.com', 'x')).rejects.toMatchObject({
      code: 'identity.auth_provider_unavailable',
    });
  });
  it('maps a network failure to authProviderUnavailable', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const provider = build(fetchImpl);
    await expect(provider.signInWithPassword('a@example.com', 'x')).rejects.toMatchObject({
      code: 'identity.auth_provider_unavailable',
    });
  });
});
describe('createGoTrueAuthProvider: signUpWithPassword', () => {
  it('posts to /signup and returns the session', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(sessionBody('user-2')));
    const provider = build(fetchImpl);
    const session = await provider.signUpWithPassword('new@example.com', 'secret');
    expect(session.userId).toBe('user-2');
    expect(lastRequest(fetchImpl).url).toBe('http://gotrue.test/signup');
  });
  it(
    "surfaces the signup guard trigger's refusal as invalidCredentials, even though GoTrue reports it as a 500 " +
      '(confirmed against the real service: a raised Postgres exception has no HTTP status GoTrue understands)',
    async () => {
      const fetchImpl = vi
        .fn()
        .mockResolvedValue(jsonResponse({ code: '23514', message: 'signup_blocked_email_disabled' }, 500));
      const provider = build(fetchImpl);
      await expect(provider.signUpWithPassword('new@example.com', 'secret')).rejects.toMatchObject({
        code: 'identity.invalid_credentials',
      });
    },
  );
  it('treats a genuine 500 with no trigger message as authProviderUnavailable, not invalidCredentials', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ msg: 'internal error' }, 500));
    const provider = build(fetchImpl);
    await expect(provider.signUpWithPassword('new@example.com', 'secret')).rejects.toMatchObject({
      code: 'identity.auth_provider_unavailable',
    });
  });
});
describe('createGoTrueAuthProvider: signOut', () => {
  it('posts to /logout with the token and a local scope', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const provider = build(fetchImpl);
    await provider.signOut('access-token-abc');
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/logout');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-token-abc');
    expect(JSON.parse(init.body as string)).toEqual({ scope: 'local' });
  });
});
describe('createGoTrueAuthProvider: refreshSession', () => {
  it('posts to the refresh_token grant and returns the new session', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(sessionBody('user-5')));
    const provider = build(fetchImpl);
    const session = await provider.refreshSession('refresh-user-5');
    expect(session).toMatchObject({
      userId: 'user-5',
      accessToken: 'access-user-5',
      refreshToken: 'refresh-user-5',
    });
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/token?grant_type=refresh_token');
    expect(JSON.parse(init.body as string)).toEqual({ refresh_token: 'refresh-user-5' });
  });
  it('maps a revoked/invalid refresh token to sessionInvalid, not tokenInvalid', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ error_code: 'refresh_token_not_found', msg: 'invalid' }, 400));
    const provider = build(fetchImpl);
    await expect(provider.refreshSession('bogus')).rejects.toMatchObject({ code: 'identity.session_invalid' });
  });
  it('maps a 429 to rateLimited', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, 429));
    const provider = build(fetchImpl);
    await expect(provider.refreshSession('a-refresh-token')).rejects.toMatchObject({
      code: 'identity.rate_limited',
    });
  });
  it('maps a 5xx to authProviderUnavailable', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ msg: 'db down' }, 503));
    const provider = build(fetchImpl);
    await expect(provider.refreshSession('a-refresh-token')).rejects.toMatchObject({
      code: 'identity.auth_provider_unavailable',
    });
  });
});
describe('createGoTrueAuthProvider: buildOAuthAuthorizeUrl', () => {
  it('builds a plain authorize URL with no PKCE params when no challenge is given', () => {
    const provider = build(vi.fn());
    const url = provider.buildOAuthAuthorizeUrl({
      provider: 'google',
      redirectTo: 'https://phottly.example/auth/callback',
      codeChallenge: null,
    });
    expect(url).toBe(
      'http://gotrue.test/authorize?provider=google&redirect_to=https%3A%2F%2Fphottly.example%2Fauth%2Fcallback',
    );
  });
  it('adds the PKCE params when a challenge is given', () => {
    const provider = build(vi.fn());
    const url = provider.buildOAuthAuthorizeUrl({
      provider: 'apple',
      redirectTo: 'https://phottly.example/auth/callback',
      codeChallenge: 'chal',
    });
    expect(url).toContain('code_challenge=chal');
    expect(url).toContain('code_challenge_method=s256');
  });
});
describe('createGoTrueAuthProvider: exchangeOAuthCode', () => {
  it('posts to the pkce grant and returns the session', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(sessionBody('user-3')));
    const provider = build(fetchImpl);
    const session = await provider.exchangeOAuthCode('auth-code', 'verifier');
    expect(session.userId).toBe('user-3');
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/token?grant_type=pkce');
    expect(JSON.parse(init.body as string)).toEqual({ auth_code: 'auth-code', code_verifier: 'verifier' });
  });
  it('maps an invalid/expired code to tokenInvalid, not invalidCredentials', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ error_code: 'flow_state_not_found', msg: 'invalid flow state' }, 404));
    const provider = build(fetchImpl);
    await expect(provider.exchangeOAuthCode('bogus', 'bogus')).rejects.toMatchObject({
      code: 'identity.token_invalid',
    });
  });
});
describe('createGoTrueAuthProvider: password recovery', () => {
  it('requestPasswordReset posts to /recover with redirect_to as a query param', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.requestPasswordReset('a@example.com', 'https://phottly.example/auth/callback?type=recovery');
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe(
      'http://gotrue.test/recover?redirect_to=https%3A%2F%2Fphottly.example%2Fauth%2Fcallback%3Ftype%3Drecovery',
    );
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@example.com' });
  });
  it('verifyRecoveryOtp exchanges a token_hash for a session', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(sessionBody('user-4')));
    const provider = build(fetchImpl);
    const session = await provider.verifyRecoveryOtp('hash-abc');
    expect(session.userId).toBe('user-4');
    expect(JSON.parse(lastRequest(fetchImpl).init.body as string)).toEqual({
      type: 'recovery',
      token_hash: 'hash-abc',
    });
  });
  it('verifyRecoveryOtp maps an expired link to tokenInvalid', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error_code: 'otp_expired', msg: 'expired' }, 403));
    const provider = build(fetchImpl);
    await expect(provider.verifyRecoveryOtp('hash-abc')).rejects.toMatchObject({ code: 'identity.token_invalid' });
  });
  it('updatePassword PUTs the new password with the given access token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.updatePassword('access-token-abc', 'new-password-9');
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/user');
    expect(init.method).toBe('PUT');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-token-abc');
    expect(JSON.parse(init.body as string)).toEqual({ password: 'new-password-9' });
  });
});
describe('createGoTrueAuthProvider: admin API', () => {
  function decodeAdminToken(fetchImpl: ReturnType<typeof vi.fn>): Record<string, unknown> {
    const { init } = lastRequest(fetchImpl);
    const auth = (init.headers as Record<string, string>).Authorization;
    const token = auth.replace('Bearer ', '');
    const [, payload] = token.split('.');
    return JSON.parse(Buffer.from(payload as string, 'base64url').toString('utf8')) as Record<string, unknown>;
  }
  it('banUser PUTs a permanent ban_duration and signs its own service_role token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.banUser('user-1' as UserId, { permanent: true, until: null });
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/admin/users/user-1');
    expect(JSON.parse(init.body as string)).toEqual({ ban_duration: '87600h' });
    expect(decodeAdminToken(fetchImpl)).toMatchObject({ role: 'service_role', aud: 'authenticated' });
  });
  it('banUser computes hours remaining for a temporary ban', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.banUser('user-1' as UserId, { permanent: false, until: new Date(NOW.getTime() + 3 * 3600000) });
    expect(JSON.parse(lastRequest(fetchImpl).init.body as string)).toEqual({ ban_duration: '3h' });
  });
  it('unbanUser PUTs ban_duration: none', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.unbanUser('user-1' as UserId);
    expect(JSON.parse(lastRequest(fetchImpl).init.body as string)).toEqual({ ban_duration: 'none' });
  });
  it('deleteUser sends DELETE', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await provider.deleteUser('user-1' as UserId);
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/admin/users/user-1');
    expect(init.method).toBe('DELETE');
  });
  it('maps a 404 to userNotFound', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ error_code: 'user_not_found', msg: 'User not found' }, 404));
    const provider = build(fetchImpl);
    await expect(provider.deleteUser('missing' as UserId)).rejects.toMatchObject({
      code: 'identity.user_not_found',
    });
  });
  it('maps an unexpected admin failure to authProviderUnavailable', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ msg: 'internal' }, 500));
    const provider = build(fetchImpl);
    await expect(provider.deleteUser('user-1' as UserId)).rejects.toMatchObject({
      code: 'identity.auth_provider_unavailable',
    });
  });
  it('getUserCreatedAt GETs the admin user and parses created_at', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ created_at: '2026-01-15T00:00:00.000Z' }));
    const provider = build(fetchImpl);
    const createdAt = await provider.getUserCreatedAt('user-1' as UserId);
    expect(createdAt).toEqual(new Date('2026-01-15T00:00:00.000Z'));
    const { url, init } = lastRequest(fetchImpl);
    expect(url).toBe('http://gotrue.test/admin/users/user-1');
    expect(init.method).toBe('GET');
  });
  it('getUserCreatedAt maps a 404 to userNotFound', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error_code: 'user_not_found' }, 404));
    const provider = build(fetchImpl);
    await expect(provider.getUserCreatedAt('missing' as UserId)).rejects.toMatchObject({
      code: 'identity.user_not_found',
    });
  });
  it('getUserEmail GETs the admin user and returns its email', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ email: 'person@example.com' }));
    const provider = build(fetchImpl);
    await expect(provider.getUserEmail('user-1' as UserId)).resolves.toBe('person@example.com');
    expect(lastRequest(fetchImpl).url).toBe('http://gotrue.test/admin/users/user-1');
  });
  it('getUserEmail returns null when GoTrue has none on file', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
    const provider = build(fetchImpl);
    await expect(provider.getUserEmail('user-1' as UserId)).resolves.toBeNull();
  });
  it('getUserEmail maps a 404 to userNotFound', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error_code: 'user_not_found' }, 404));
    const provider = build(fetchImpl);
    await expect(provider.getUserEmail('missing' as UserId)).rejects.toMatchObject({
      code: 'identity.user_not_found',
    });
  });
});
