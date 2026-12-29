import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { AuthSession, VerifiedSession } from '@/server/contexts/identity';
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/server/contexts/identity/interface/http/session-cookies';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { createSessionProxy, resolveSession, type SessionAuthPort } from './session-proxy';
const NOW = new Date('2026-01-01T00:00:00.000Z');
const USER_ID = 'user-1' as UserId;
function freshSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    userId: USER_ID,
    accessToken: 'new-access-token',
    refreshToken: 'new-refresh-token',
    expiresAt: new Date(NOW.getTime() + 3600000),
    ...overrides,
  };
}
function fakeAuth(overrides: Partial<SessionAuthPort> = {}): SessionAuthPort {
  return {
    verifySession: vi.fn(async () => null),
    refreshSession: vi.fn(async () => freshSession()),
    ...overrides,
  };
}
describe('resolveSession', () => {
  it('is authenticated with unchanged cookies when the access token is valid and far from expiry', async () => {
    const verified: VerifiedSession = { userId: USER_ID, expiresAt: new Date(NOW.getTime() + 3600000) };
    const auth = fakeAuth({ verifySession: vi.fn(async () => verified) });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: 'access', refreshToken: 'refresh' },
    );
    expect(outcome).toEqual({ authenticated: true, cookies: 'unchanged' });
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });
  it('refreshes when the access token is valid but inside the refresh window', async () => {
    const verified: VerifiedSession = { userId: USER_ID, expiresAt: new Date(NOW.getTime() + 30000) };
    const session = freshSession();
    const auth = fakeAuth({
      verifySession: vi.fn(async () => verified),
      refreshSession: vi.fn(async () => session),
    });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: 'access', refreshToken: 'refresh' },
    );
    expect(outcome).toEqual({ authenticated: true, cookies: 'refreshed', session });
    expect(auth.refreshSession).toHaveBeenCalledWith('refresh');
  });
  it('refreshes when the access token is missing but a refresh token exists', async () => {
    const session = freshSession();
    const auth = fakeAuth({ refreshSession: vi.fn(async () => session) });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: null, refreshToken: 'refresh' },
    );
    expect(outcome).toEqual({ authenticated: true, cookies: 'refreshed', session });
  });
  it('refreshes when the access token fails local verification (expired or forged)', async () => {
    const session = freshSession();
    const auth = fakeAuth({ verifySession: vi.fn(async () => null), refreshSession: vi.fn(async () => session) });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: 'stale', refreshToken: 'refresh' },
    );
    expect(outcome).toEqual({ authenticated: true, cookies: 'refreshed', session });
  });
  it('clears cookies and is unauthenticated when the refresh token is rejected', async () => {
    const auth = fakeAuth({
      verifySession: vi.fn(async () => null),
      refreshSession: vi.fn(async () => {
        throw new Error('revoked');
      }),
    });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: 'stale', refreshToken: 'revoked-refresh' },
    );
    expect(outcome).toEqual({ authenticated: false, cookies: 'cleared' });
  });
  it('clears a stale access cookie when there is no refresh token to try', async () => {
    const auth = fakeAuth({ verifySession: vi.fn(async () => null) });
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: 'stale', refreshToken: null },
    );
    expect(outcome).toEqual({ authenticated: false, cookies: 'cleared' });
  });
  it('leaves cookies unchanged when there is no session at all', async () => {
    const auth = fakeAuth();
    const outcome = await resolveSession(
      { auth, now: NOW, refreshWindowMs: 60000 },
      { accessToken: null, refreshToken: null },
    );
    expect(outcome).toEqual({ authenticated: false, cookies: 'unchanged' });
  });
});
function requestTo(pathname: string, cookieHeader?: string): NextRequest {
  const headers = cookieHeader ? { cookie: cookieHeader } : undefined;
  return new NextRequest(new URL(pathname, 'http://localhost'), headers ? { headers } : undefined);
}
describe('createSessionProxy', () => {
  it('redirects a protected path to /sign-in, preserving the destination, when there is no session', async () => {
    const proxy = createSessionProxy({ auth: fakeAuth(), clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/app/studio?tab=products'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `http://localhost/sign-in?redirectTo=${encodeURIComponent('/app/studio?tab=products')}`,
    );
  });
  it('redirects a protected /admin path the same way', async () => {
    const proxy = createSessionProxy({ auth: fakeAuth(), clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/admin/users'));
    expect(response.headers.get('location')).toBe(
      `http://localhost/sign-in?redirectTo=${encodeURIComponent('/admin/users')}`,
    );
  });
  it('bounces a signed-in session off the auth routes to /app', async () => {
    const verified: VerifiedSession = { userId: USER_ID, expiresAt: new Date(NOW.getTime() + 3600000) };
    const auth = fakeAuth({ verifySession: vi.fn(async () => verified) });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: true });
    for (const path of ['/sign-in', '/sign-up', '/forgot-password', '/purchase']) {
      const response = await proxy(requestTo(path, `${SESSION_COOKIE_NAME}=valid-token`));
      expect(response.headers.get('location'), path).toBe('http://localhost/app');
    }
  });
  it('forwards x-intended-path to the render on a protected pass-through', async () => {
    const verified: VerifiedSession = { userId: USER_ID, expiresAt: new Date(NOW.getTime() + 3600000) };
    const auth = fakeAuth({ verifySession: vi.fn(async () => verified) });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/app/ai-studio?tab=products', `${SESSION_COOKIE_NAME}=valid-token`));
    expect(response.headers.get('x-middleware-request-x-intended-path')).toBe('/app/ai-studio?tab=products');
  });
  it('passes a protected path through, untouched, when the session is already valid', async () => {
    const verified: VerifiedSession = { userId: USER_ID, expiresAt: new Date(NOW.getTime() + 3600000) };
    const auth = fakeAuth({ verifySession: vi.fn(async () => verified) });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/app', `${SESSION_COOKIE_NAME}=valid-token`));
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });
  it('does not redirect an unprotected path with no session', async () => {
    const proxy = createSessionProxy({ auth: fakeAuth(), clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/pricing'));
    expect(response.headers.get('location')).toBeNull();
  });
  it('writes fresh cookies, forwards them to the render, and lets a protected request through when a refresh succeeds', async () => {
    const session = freshSession();
    const auth = fakeAuth({ verifySession: vi.fn(async () => null), refreshSession: vi.fn(async () => session) });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(
      requestTo('/app', `${SESSION_COOKIE_NAME}=stale;${REFRESH_COOKIE_NAME}=a-refresh-token;theme=dark`),
    );
    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get(SESSION_COOKIE_NAME)?.value).toBe(session.accessToken);
    expect(response.cookies.get(REFRESH_COOKIE_NAME)?.value).toBe(session.refreshToken);
    const accessCookie = response.cookies.get(SESSION_COOKIE_NAME);
    expect(accessCookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
    const forwardedCookie = response.headers.get('x-middleware-request-cookie') ?? '';
    expect(forwardedCookie).toContain(`${SESSION_COOKIE_NAME}=${session.accessToken}`);
    expect(forwardedCookie).toContain(`${REFRESH_COOKIE_NAME}=${session.refreshToken}`);
    expect(forwardedCookie).toContain('theme=dark');
    expect(forwardedCookie).not.toContain('=stale');
  });
  it('clears cookies and redirects a protected path when the refresh fails', async () => {
    const auth = fakeAuth({
      verifySession: vi.fn(async () => null),
      refreshSession: vi.fn(async () => {
        throw new Error('revoked');
      }),
    });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: true });
    const response = await proxy(requestTo('/app', `${SESSION_COOKIE_NAME}=stale;${REFRESH_COOKIE_NAME}=revoked`));
    expect(response.headers.get('location')).toBe(
      `http://localhost/sign-in?redirectTo=${encodeURIComponent('/app')}`,
    );
    expect(response.cookies.get(SESSION_COOKIE_NAME)).toBeDefined();
  });
  it('marks written cookies Secure: false when told the environment is development', async () => {
    const session = freshSession();
    const auth = fakeAuth({ verifySession: vi.fn(async () => null), refreshSession: vi.fn(async () => session) });
    const proxy = createSessionProxy({ auth, clock: fixedClock(NOW), secureCookies: false });
    const response = await proxy(requestTo('/app', `${REFRESH_COOKIE_NAME}=a-refresh-token`));
    expect(response.cookies.get(SESSION_COOKIE_NAME)).toMatchObject({ secure: false });
  });
});
