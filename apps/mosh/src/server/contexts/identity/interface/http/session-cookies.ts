import type { AuthSession } from '../../application/ports';
import { SESSION_COOKIE_NAME } from './resolve-actor';
export { SESSION_COOKIE_NAME };
export const REFRESH_COOKIE_NAME = 'phottly_refresh';
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 34 * 24 * 60 * 60;
export type CookieAttributes = {
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: 'lax';
  readonly path: string;
  readonly maxAge: number;
};
export interface CookieWriter {
  set(name: string, value: string, options: CookieAttributes): void;
  delete(name: string): void;
}
export interface CookieReader {
  get(name: string):
    | {
        readonly value: string;
      }
    | undefined;
}
export type WriteSessionCookiesOptions = {
  readonly now: Date;
  readonly secure: boolean;
};
function attributes(secure: boolean, maxAge: number): CookieAttributes {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge };
}
export function writeSessionCookies(
  store: CookieWriter,
  session: AuthSession,
  options: WriteSessionCookiesOptions,
): void {
  const accessMaxAge = Math.max(0, Math.floor((session.expiresAt.getTime() - options.now.getTime()) / 1000));
  store.set(SESSION_COOKIE_NAME, session.accessToken, attributes(options.secure, accessMaxAge));
  store.set(REFRESH_COOKIE_NAME, session.refreshToken, attributes(options.secure, REFRESH_COOKIE_MAX_AGE_SECONDS));
}
export function clearSessionCookies(store: CookieWriter): void {
  store.delete(SESSION_COOKIE_NAME);
  store.delete(REFRESH_COOKIE_NAME);
}
export type SessionCookies = {
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
};
export function readSessionCookies(store: CookieReader): SessionCookies {
  return {
    accessToken: store.get(SESSION_COOKIE_NAME)?.value ?? null,
    refreshToken: store.get(REFRESH_COOKIE_NAME)?.value ?? null,
  };
}
export function sessionCookieHeader(cookieHeader: string | null, session: AuthSession): string {
  const kept = (cookieHeader ?? '')
    .split(';')
    .map((pair) => pair.trim())
    .filter(
      (pair) =>
        pair.length > 0 &&
        !pair.startsWith(`${SESSION_COOKIE_NAME}=`) &&
        !pair.startsWith(`${REFRESH_COOKIE_NAME}=`),
    );
  kept.push(`${SESSION_COOKIE_NAME}=${session.accessToken}`, `${REFRESH_COOKIE_NAME}=${session.refreshToken}`);
  return kept.join('; ');
}
