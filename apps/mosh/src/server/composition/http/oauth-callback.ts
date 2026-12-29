import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { AuthSession } from '@/server/contexts/identity';
import { writeSessionCookies } from '@/server/contexts/identity/interface/http/session-cookies';
import type { Clock } from '@/server/kernel/application/ports';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { getApp, getPlatform } from '../app';
import { OAUTH_NEXT_COOKIE_NAME, OAUTH_VERIFIER_COOKIE_NAME, safeOAuthNext } from './oauth-verifier-cookie';
export type OAuthCallbackDeps = {
  readonly completeOAuthSignIn: (input: {
    readonly code: string;
    readonly codeVerifier: string | null;
  }) => Promise<AuthSession>;
  readonly clock: Clock;
  readonly secureCookies: boolean;
  readonly signedInPath: string;
  readonly failurePath: string;
};
function redirectTo(request: NextRequest, path: string): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.url));
  response.cookies.delete(OAUTH_VERIFIER_COOKIE_NAME);
  return response;
}
function signedInTarget(request: NextRequest, fallback: string): string {
  return safeOAuthNext(request.cookies.get(OAUTH_NEXT_COOKIE_NAME)?.value) ?? fallback;
}
export function createOAuthCallbackHandler(deps: OAuthCallbackDeps) {
  return async function handleOAuthCallback(request: NextRequest): Promise<NextResponse> {
    const code = request.nextUrl.searchParams.get('code');
    if (!code) return redirectTo(request, `${deps.failurePath}?error=oauth_callback_failed`);
    const codeVerifier = request.cookies.get(OAUTH_VERIFIER_COOKIE_NAME)?.value ?? null;
    try {
      const session = await deps.completeOAuthSignIn({ code, codeVerifier });
      const response = redirectTo(request, signedInTarget(request, deps.signedInPath));
      response.cookies.delete(OAUTH_NEXT_COOKIE_NAME);
      writeSessionCookies(response.cookies, session, { now: deps.clock.now(), secure: deps.secureCookies });
      return response;
    } catch {
      return redirectTo(request, `${deps.failurePath}?error=oauth_callback_failed`);
    }
  };
}
export const handleOAuthCallback = (request: NextRequest): Promise<NextResponse> =>
  createOAuthCallbackHandler({
    completeOAuthSignIn: (input) => getApp().identity.completeOAuthSignIn(input),
    clock: getPlatform().clock,
    secureCookies: kernelConfig().APP_ENV !== 'local' || kernelConfig().APP_ORIGIN.startsWith('https://'),
    signedInPath: '/app',
    failurePath: '/sign-in',
  })(request);
