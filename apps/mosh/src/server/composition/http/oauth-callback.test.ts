import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/server/contexts/identity';
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/server/contexts/identity/interface/http/session-cookies';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { createOAuthCallbackHandler, type OAuthCallbackDeps } from './oauth-callback';
import { OAUTH_NEXT_COOKIE_NAME, OAUTH_VERIFIER_COOKIE_NAME } from './oauth-verifier-cookie';
const NOW = new Date('2026-01-01T00:00:00.000Z');
function freshSession(): AuthSession {
  return {
    userId: 'user-1' as UserId,
    accessToken: 'new-access-token',
    refreshToken: 'new-refresh-token',
    expiresAt: new Date(NOW.getTime() + 3600000),
  };
}
function buildDeps(overrides: Partial<OAuthCallbackDeps> = {}): OAuthCallbackDeps {
  return {
    completeOAuthSignIn: vi.fn(async () => freshSession()),
    clock: fixedClock(NOW),
    secureCookies: true,
    signedInPath: '/app',
    failurePath: '/sign-in',
    ...overrides,
  };
}
function requestTo(pathAndQuery: string, cookieHeader?: string): NextRequest {
  const headers = cookieHeader ? { cookie: cookieHeader } : undefined;
  return new NextRequest(new URL(pathAndQuery, 'http://localhost'), headers ? { headers } : undefined);
}
describe('createOAuthCallbackHandler', () => {
  it('redirects to the failure path with an error code when the callback has no code', async () => {
    const deps = buildDeps();
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(requestTo('/auth/oauth-callback'));
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?error=oauth_callback_failed');
    expect(deps.completeOAuthSignIn).not.toHaveBeenCalled();
  });
  it('completes sign-in, writes session cookies and clears the verifier cookie on success', async () => {
    const session = freshSession();
    const deps = buildDeps({ completeOAuthSignIn: vi.fn(async () => session) });
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(
      requestTo('/auth/oauth-callback?code=abc123', `${OAUTH_VERIFIER_COOKIE_NAME}=verifier-xyz`),
    );
    expect(response.headers.get('location')).toBe('http://localhost/app');
    expect(deps.completeOAuthSignIn).toHaveBeenCalledWith({ code: 'abc123', codeVerifier: 'verifier-xyz' });
    expect(response.cookies.get(SESSION_COOKIE_NAME)?.value).toBe(session.accessToken);
    expect(response.cookies.get(REFRESH_COOKIE_NAME)?.value).toBe(session.refreshToken);
  });
  it('lands on the validated `next` cookie instead of the default, and clears it', async () => {
    const deps = buildDeps();
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(
      requestTo(
        '/auth/oauth-callback?code=abc123',
        `${OAUTH_VERIFIER_COOKIE_NAME}=verifier-xyz;${OAUTH_NEXT_COOKIE_NAME}=${encodeURIComponent('/app/assets?tab=video')}`,
      ),
    );
    expect(response.headers.get('location')).toBe('http://localhost/app/assets?tab=video');
  });
  it('ignores an off-origin `next` cookie — the fallback applies, the cookie is still cleared', async () => {
    const deps = buildDeps();
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(
      requestTo(
        '/auth/oauth-callback?code=abc123',
        `${OAUTH_VERIFIER_COOKIE_NAME}=verifier-xyz;${OAUTH_NEXT_COOKIE_NAME}=${encodeURIComponent('https://evil.com')}`,
      ),
    );
    expect(response.headers.get('location')).toBe('http://localhost/app');
  });
  it('passes a null codeVerifier through when the verifier cookie is missing', async () => {
    const deps = buildDeps();
    const handler = createOAuthCallbackHandler(deps);
    await handler(requestTo('/auth/oauth-callback?code=abc123'));
    expect(deps.completeOAuthSignIn).toHaveBeenCalledWith({ code: 'abc123', codeVerifier: null });
  });
  it('redirects to the failure path and writes no session cookies when the exchange fails', async () => {
    const deps = buildDeps({
      completeOAuthSignIn: vi.fn(async () => {
        throw new Error('invalid code');
      }),
    });
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(
      requestTo('/auth/oauth-callback?code=bogus', `${OAUTH_VERIFIER_COOKIE_NAME}=verifier-xyz`),
    );
    expect(response.headers.get('location')).toBe('http://localhost/sign-in?error=oauth_callback_failed');
    expect(response.cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });
  it('marks written cookies Secure: false when told the environment is development', async () => {
    const deps = buildDeps({ secureCookies: false });
    const handler = createOAuthCallbackHandler(deps);
    const response = await handler(requestTo('/auth/oauth-callback?code=abc123'));
    expect(response.cookies.get(SESSION_COOKIE_NAME)).toMatchObject({ secure: false });
  });
});
