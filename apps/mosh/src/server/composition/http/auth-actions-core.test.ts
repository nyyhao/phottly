import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/server/contexts/identity';
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  type CookieAttributes,
} from '@/server/contexts/identity/interface/http/session-cookies';
import { AppError } from '@/server/kernel/domain/errors';
import type { UserId } from '@/server/kernel/domain/brand';
import {
  beginOAuthSignIn,
  completePasswordReset,
  requestPasswordReset,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  type AuthActionsDeps,
} from './auth-actions-core';
import { OAUTH_CALLBACK_PATH, OAUTH_NEXT_COOKIE_NAME, OAUTH_VERIFIER_COOKIE_NAME } from './oauth-verifier-cookie';
const NOW = new Date('2026-01-01T00:00:00.000Z');
const APP_ORIGIN = 'https://phottly.example';
function session(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    userId: 'user-1' as UserId,
    accessToken: 'access-token-1',
    refreshToken: 'refresh-token-1',
    expiresAt: new Date(NOW.getTime() + 3600000),
    ...overrides,
  };
}
type RecordedSet = {
  readonly name: string;
  readonly value: string;
  readonly options: CookieAttributes;
};
function fakeCookieStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const sets: RecordedSet[] = [];
  const deletions: string[] = [];
  return {
    sets,
    deletions,
    get: (name: string) => (values.has(name) ? { value: values.get(name) as string } : undefined),
    set: (name: string, value: string, options: CookieAttributes) => {
      values.set(name, value);
      sets.push({ name, value, options });
    },
    delete: (name: string) => {
      values.delete(name);
      deletions.push(name);
    },
  };
}
function buildDeps(overrides: Partial<AuthActionsDeps> = {}): {
  deps: AuthActionsDeps;
  store: ReturnType<typeof fakeCookieStore>;
} {
  const store = fakeCookieStore();
  const identity: AuthActionsDeps['identity'] = {
    signInWithPassword: vi.fn(async () => session()),
    signUpWithPassword: vi.fn(async () => session()),
    signOut: vi.fn(async () => undefined),
    requestPasswordReset: vi.fn(async () => undefined),
    verifyPasswordRecovery: vi.fn(async () => session()),
    completePasswordReset: vi.fn(async () => undefined),
    beginOAuthSignIn: vi.fn(() => ({ url: 'https://gotrue.example/authorize?provider=google' })),
  };
  const deps: AuthActionsDeps = {
    identity,
    cookies: async () => store,
    now: () => NOW,
    secureCookies: true,
    appOrigin: APP_ORIGIN,
    remoteIp: async () => '203.0.113.9',
    rateLimiter: { consume: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })) },
    ...overrides,
  };
  return { deps, store };
}
const testPassword = randomUUID();
describe('signInWithPassword', () => {
  it('returns a field error and never calls identity for a malformed email', async () => {
    const { deps } = buildDeps();
    const result = await signInWithPassword(deps, { email: 'not-an-email', password: 'x' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('kernel.invalid_input');
      expect(result.error.fieldErrors).toHaveProperty('email');
    }
    expect(deps.identity.signInWithPassword).not.toHaveBeenCalled();
  });
  it('writes both session cookies on success', async () => {
    const { deps, store } = buildDeps();
    const result = await signInWithPassword(deps, { email: 'a@example.com', password: 'secret' });
    expect(result).toEqual({ ok: true, data: undefined });
    expect(deps.identity.signInWithPassword).toHaveBeenCalledWith({ email: 'a@example.com', password: 'secret' });
    expect(store.get(SESSION_COOKIE_NAME)?.value).toBe('access-token-1');
    expect(store.get(REFRESH_COOKIE_NAME)?.value).toBe('refresh-token-1');
  });
  it('maps a thrown AppError to its stable code and message, writing no cookies', async () => {
    const { deps, store } = buildDeps({
      identity: {
        ...buildDeps().deps.identity,
        signInWithPassword: vi.fn(async () => {
          throw new AppError('invalid', 'identity.invalid_credentials', 'That email or password is not right.');
        }),
      },
    });
    const result = await signInWithPassword(deps, { email: 'a@example.com', password: 'wrong' });
    expect(result).toEqual({
      ok: false,
      error: { code: 'identity.invalid_credentials', message: 'That email or password is not right.' },
    });
    expect(store.sets).toHaveLength(0);
  });
  it('maps a non-AppError failure to a generic internal error', async () => {
    const { deps } = buildDeps({
      identity: {
        ...buildDeps().deps.identity,
        signInWithPassword: vi.fn(async () => {
          throw new Error('boom');
        }),
      },
    });
    const result = await signInWithPassword(deps, { email: 'a@example.com', password: 'x' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('kernel.internal');
  });
});
describe('signUpWithPassword', () => {
  it('passes the resolved remote IP through to identity and writes cookies on success', async () => {
    const { deps, store } = buildDeps();
    const result = await signUpWithPassword(deps, {
      email: 'new@example.com',
      password: testPassword,
      humanVerificationToken: 'tok',
    });
    expect(result.ok).toBe(true);
    expect(deps.identity.signUpWithPassword).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: testPassword,
      humanVerificationToken: 'tok',
      remoteIp: '203.0.113.9',
    });
    expect(store.get(SESSION_COOKIE_NAME)).toBeDefined();
  });
  it('rejects a password shorter than the minimum before calling identity', async () => {
    const { deps } = buildDeps();
    const result = await signUpWithPassword(deps, {
      email: 'new@example.com',
      password: 'abc',
      humanVerificationToken: null,
    });
    expect(result.ok).toBe(false);
    expect(deps.identity.signUpWithPassword).not.toHaveBeenCalled();
  });
});
describe('signOut', () => {
  it('clears cookies and returns ok without calling identity when there is no session cookie', async () => {
    const { deps, store } = buildDeps();
    const result = await signOut(deps);
    expect(result).toEqual({ ok: true, data: undefined });
    expect(deps.identity.signOut).not.toHaveBeenCalled();
    expect(store.deletions).toEqual(expect.arrayContaining([SESSION_COOKIE_NAME, REFRESH_COOKIE_NAME]));
  });
  it('clears cookies and revokes the session through identity when one exists', async () => {
    const { deps, store } = buildDeps();
    store.set(SESSION_COOKIE_NAME, 'access-token-1', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 3600,
    });
    const result = await signOut(deps);
    expect(result).toEqual({ ok: true, data: undefined });
    expect(deps.identity.signOut).toHaveBeenCalledWith('access-token-1');
    expect(store.deletions).toEqual(expect.arrayContaining([SESSION_COOKIE_NAME, REFRESH_COOKIE_NAME]));
  });
  it('still leaves cookies cleared even when the remote revocation fails, but reports the error', async () => {
    const { deps: base } = buildDeps();
    const store = fakeCookieStore({ [SESSION_COOKIE_NAME]: 'access-token-1' });
    const deps: AuthActionsDeps = {
      ...base,
      cookies: async () => store,
      identity: {
        ...base.identity,
        signOut: vi.fn(async () => {
          throw new AppError(
            'unavailable',
            'identity.auth_provider_unavailable',
            'Sign-in is temporarily unavailable.',
          );
        }),
      },
    };
    const result = await signOut(deps);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('identity.auth_provider_unavailable');
    expect(store.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });
});
describe('requestPasswordReset', () => {
  it('sends the redirect built from the configured app origin', async () => {
    const { deps } = buildDeps();
    const result = await requestPasswordReset(deps, { email: 'a@example.com' });
    expect(result).toEqual({ ok: true, data: undefined });
    expect(deps.identity.requestPasswordReset).toHaveBeenCalledWith({
      email: 'a@example.com',
      redirectTo: `${APP_ORIGIN}/reset-password`,
    });
  });
  it('maps a provider failure to a typed error', async () => {
    const { deps: base } = buildDeps();
    const deps: AuthActionsDeps = {
      ...base,
      identity: {
        ...base.identity,
        requestPasswordReset: vi.fn(async () => {
          throw new AppError(
            'unavailable',
            'identity.auth_provider_unavailable',
            'Sign-in is temporarily unavailable.',
          );
        }),
      },
    };
    const result = await requestPasswordReset(deps, { email: 'a@example.com' });
    expect(result.ok).toBe(false);
  });
});
describe('completePasswordReset', () => {
  it('verifies the recovery token, updates the password, and signs the account in', async () => {
    const recoverySession = session({ accessToken: 'recovery-access', refreshToken: 'recovery-refresh' });
    const { deps, store } = buildDeps({
      identity: {
        ...buildDeps().deps.identity,
        verifyPasswordRecovery: vi.fn(async () => recoverySession),
      },
    });
    const result = await completePasswordReset(deps, { tokenHash: 'hash-abc', newPassword: testPassword });
    expect(result).toEqual({ ok: true, data: undefined });
    expect(deps.identity.verifyPasswordRecovery).toHaveBeenCalledWith('hash-abc');
    expect(deps.identity.completePasswordReset).toHaveBeenCalledWith({
      accessToken: 'recovery-access',
      newPassword: testPassword,
    });
    expect(store.get(SESSION_COOKIE_NAME)?.value).toBe('recovery-access');
  });
  it('never calls completePasswordReset or writes cookies when the recovery token itself is invalid', async () => {
    const { deps, store } = buildDeps({
      identity: {
        ...buildDeps().deps.identity,
        verifyPasswordRecovery: vi.fn(async () => {
          throw new AppError('invalid', 'identity.token_invalid', 'This link is no longer valid.');
        }),
      },
    });
    const result = await completePasswordReset(deps, { tokenHash: 'bad-hash', newPassword: testPassword });
    expect(result.ok).toBe(false);
    expect(deps.identity.completePasswordReset).not.toHaveBeenCalled();
    expect(store.sets).toHaveLength(0);
  });
});
describe('beginOAuthSignIn', () => {
  it('stores a PKCE verifier cookie and asks identity for the authorize URL with its S256 challenge', async () => {
    const { deps, store } = buildDeps();
    const result = await beginOAuthSignIn(deps, { provider: 'google' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.url).toContain('authorize');
    expect(store.sets).toHaveLength(1);
    const verifierCookie = store.sets[0];
    expect(verifierCookie?.name).toBe(OAUTH_VERIFIER_COOKIE_NAME);
    expect(verifierCookie?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
    const [{ codeChallenge, provider, redirectTo }] = (deps.identity.beginOAuthSignIn as ReturnType<typeof vi.fn>)
      .mock.calls[0] as [
      {
        codeChallenge: string;
        provider: string;
        redirectTo: string;
      },
    ];
    expect(provider).toBe('google');
    expect(redirectTo).toBe(`${APP_ORIGIN}${OAUTH_CALLBACK_PATH}`);
    expect(codeChallenge).toBe(
      createHash('sha256')
        .update(verifierCookie?.value as string)
        .digest('base64url'),
    );
  });
  it('stores a same-origin `next` in its own cookie for the callback to land on', async () => {
    const { deps, store } = buildDeps();
    const result = await beginOAuthSignIn(deps, { provider: 'google', next: '/app/assets?tab=video' });
    expect(result.ok).toBe(true);
    const nextCookie = store.sets.find((set) => set.name === OAUTH_NEXT_COOKIE_NAME);
    expect(nextCookie?.value).toBe('/app/assets?tab=video');
    expect(nextCookie?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  });
  it.each(['https://evil.com', '//evil.com', '\\\\evil.com', '/sign-in?redirectTo=/app'])(
    'drops an unsafe `next` (%s) instead of storing it',
    async (next) => {
      const { deps, store } = buildDeps();
      const result = await beginOAuthSignIn(deps, { provider: 'google', next });
      expect(result.ok).toBe(true);
      expect(store.sets.some((set) => set.name === OAUTH_NEXT_COOKIE_NAME)).toBe(false);
    },
  );
  it('rejects an unknown provider before touching cookies or identity', async () => {
    const { deps, store } = buildDeps();
    const result = await beginOAuthSignIn(deps, { provider: 'facebook' });
    expect(result.ok).toBe(false);
    expect(store.sets).toHaveLength(0);
    expect(deps.identity.beginOAuthSignIn).not.toHaveBeenCalled();
  });
});

it('throttles authentication before calling the identity service', async () => {
  const consume = vi
    .fn()
    .mockResolvedValueOnce({ allowed: true })
    .mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 60 });
  const { deps } = buildDeps({ rateLimiter: { consume } });
  const result = await signInWithPassword(deps, { email: 'demo@example.org', password: 'example' });
  expect(result).toMatchObject({ ok: false, error: { code: 'kernel.rate_limited' } });
  expect(deps.identity.signInWithPassword).not.toHaveBeenCalled();
  expect(consume.mock.calls[0][0]).toBe('auth');
  expect(consume.mock.calls[1][0]).toBe('auth-account');
  expect(JSON.stringify(consume.mock.calls)).not.toContain('demo@example.org');
});
