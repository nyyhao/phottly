import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { AuthSession, VerifiedSession } from '@/server/contexts/identity';
import {
  clearSessionCookies,
  readSessionCookies,
  sessionCookieHeader,
  type SessionCookies,
  writeSessionCookies,
} from '@/server/contexts/identity/interface/http/session-cookies';
import type { Clock } from '@/server/kernel/application/ports';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { getApp, getPlatform } from '../app';
const PROTECTED_PATH_PREFIXES = ['/app', '/admin'] as const;
const BOUNCE_IF_SIGNED_IN = new Set(['/sign-in', '/sign-up', '/forgot-password', '/purchase']);
function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
const DEFAULT_REFRESH_WINDOW_MS = 60000;
export type SessionAuthPort = {
  readonly verifySession: (accessToken: string) => Promise<VerifiedSession | null>;
  readonly refreshSession: (refreshToken: string) => Promise<AuthSession>;
};
export type SessionOutcome =
  | {
      readonly authenticated: true;
      readonly cookies: 'unchanged';
    }
  | {
      readonly authenticated: true;
      readonly cookies: 'refreshed';
      readonly session: AuthSession;
    }
  | {
      readonly authenticated: false;
      readonly cookies: 'unchanged';
    }
  | {
      readonly authenticated: false;
      readonly cookies: 'cleared';
    };
export type ResolveSessionDeps = {
  readonly auth: SessionAuthPort;
  readonly now: Date;
  readonly refreshWindowMs: number;
};
export async function resolveSession(deps: ResolveSessionDeps, cookies: SessionCookies): Promise<SessionOutcome> {
  if (cookies.accessToken) {
    const verified = await deps.auth.verifySession(cookies.accessToken);
    if (verified && verified.expiresAt.getTime() - deps.now.getTime() > deps.refreshWindowMs) {
      return { authenticated: true, cookies: 'unchanged' };
    }
  }
  if (cookies.refreshToken) {
    try {
      const session = await deps.auth.refreshSession(cookies.refreshToken);
      return { authenticated: true, cookies: 'refreshed', session };
    } catch {
      return { authenticated: false, cookies: 'cleared' };
    }
  }
  return { authenticated: false, cookies: cookies.accessToken ? 'cleared' : 'unchanged' };
}
export type SessionProxyDeps = {
  readonly auth: SessionAuthPort;
  readonly clock: Clock;
  readonly secureCookies: boolean;
  readonly refreshWindowMs?: number;
};
export function createSessionProxy(deps: SessionProxyDeps) {
  return async function sessionProxy(request: NextRequest): Promise<NextResponse> {
    const now = deps.clock.now();
    const pathname = request.nextUrl.pathname;
    const outcome = await resolveSession(
      { auth: deps.auth, now, refreshWindowMs: deps.refreshWindowMs ?? DEFAULT_REFRESH_WINDOW_MS },
      readSessionCookies(request.cookies),
    );
    const requestHeaders = new Headers(request.headers);
    if (outcome.cookies === 'refreshed') {
      requestHeaders.set('cookie', sessionCookieHeader(request.headers.get('cookie'), outcome.session));
    }
    let response: NextResponse;
    if (!outcome.authenticated && isProtectedPath(pathname)) {
      const url = new URL('/sign-in', request.url);
      url.searchParams.set('redirectTo', `${pathname}${request.nextUrl.search}`);
      response = NextResponse.redirect(url);
    } else if (outcome.authenticated && BOUNCE_IF_SIGNED_IN.has(pathname)) {
      response = NextResponse.redirect(new URL('/app', request.url));
    } else {
      if (isProtectedPath(pathname)) requestHeaders.set('x-intended-path', `${pathname}${request.nextUrl.search}`);
      response = NextResponse.next({ request: { headers: requestHeaders } });
    }
    if (outcome.cookies === 'refreshed')
      writeSessionCookies(response.cookies, outcome.session, { now, secure: deps.secureCookies });
    else if (outcome.cookies === 'cleared') clearSessionCookies(response.cookies);
    return response;
  };
}
export const sessionProxy = (request: NextRequest): Promise<NextResponse> =>
  createSessionProxy({
    auth: { verifySession: getApp().identity.verifySession, refreshSession: getApp().identity.refreshSession },
    clock: getPlatform().clock,
    secureCookies: kernelConfig().APP_ENV !== 'local' || kernelConfig().APP_ORIGIN.startsWith('https://'),
  })(request);
