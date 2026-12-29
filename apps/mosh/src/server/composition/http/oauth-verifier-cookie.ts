import type { CookieAttributes } from '@/server/contexts/identity/interface/http/session-cookies';
export const OAUTH_VERIFIER_COOKIE_NAME = 'phottly_oauth_verifier';
export const OAUTH_CALLBACK_PATH = '/auth/oauth-callback';
const OAUTH_VERIFIER_COOKIE_MAX_AGE_SECONDS = 600;
export function oauthVerifierCookieAttributes(secure: boolean): CookieAttributes {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: OAUTH_VERIFIER_COOKIE_MAX_AGE_SECONDS };
}
export const OAUTH_NEXT_COOKIE_NAME = 'phottly_oauth_next';
export function oauthNextCookieAttributes(secure: boolean): CookieAttributes {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: OAUTH_VERIFIER_COOKIE_MAX_AGE_SECONDS };
}
const REDIRECT_SENTINEL_ORIGIN = 'https://redirect.invalid';
export function safeOAuthNext(target: string | null | undefined): string | null {
  const value = target?.trim();
  if (!value) return null;
  let resolved: URL;
  try {
    resolved = new URL(value, REDIRECT_SENTINEL_ORIGIN);
  } catch {
    return null;
  }
  if (resolved.origin !== REDIRECT_SENTINEL_ORIGIN) return null;
  const path = resolved.pathname + resolved.search + resolved.hash;
  if (path.startsWith('/sign-in') || path.startsWith('/sign-up')) return null;
  return path;
}
