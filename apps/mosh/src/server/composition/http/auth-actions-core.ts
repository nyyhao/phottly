import { createHash } from 'node:crypto';
import type { RateLimiter } from '@/server/kernel/application/rate-limiter';
import { RATE_LIMITS } from '@/server/kernel/interface/http/rate-limits';
import {
  beginOAuthSignInRequest,
  completePasswordResetRequest,
  requestPasswordResetRequest,
  signInWithPasswordRequest,
  signUpWithPasswordRequest,
  type CompletePasswordResetRequest,
  type RequestPasswordResetRequest,
  type SignInWithPasswordRequest,
  type SignUpWithPasswordRequest,
} from '@/contracts/identity';
import type { AuthSession } from '@/server/contexts/identity';
import { SESSION_COOKIE_NAME } from '@/server/contexts/identity/interface/http/resolve-actor';
import {
  clearSessionCookies,
  type CookieReader,
  type CookieWriter,
  writeSessionCookies,
} from '@/server/contexts/identity/interface/http/session-cookies';
import type { App } from '../app';
import { parseActionInput, toActionError, type ActionError, type ActionResult } from './action-result';
import {
  OAUTH_CALLBACK_PATH,
  OAUTH_NEXT_COOKIE_NAME,
  OAUTH_VERIFIER_COOKIE_NAME,
  oauthNextCookieAttributes,
  oauthVerifierCookieAttributes,
  safeOAuthNext,
} from './oauth-verifier-cookie';
import { generatePkcePair } from './pkce';
export type AuthActionError = ActionError;
export type AuthActionResult<T = undefined> = ActionResult<T>;
export type AuthActionsDeps = {
  readonly rateLimiter: RateLimiter;
  readonly identity: Pick<
    App['identity'],
    | 'signInWithPassword'
    | 'signUpWithPassword'
    | 'signOut'
    | 'requestPasswordReset'
    | 'verifyPasswordRecovery'
    | 'completePasswordReset'
    | 'beginOAuthSignIn'
  >;
  readonly cookies: () => Promise<CookieReader & CookieWriter>;
  readonly now: () => Date;
  readonly secureCookies: boolean;
  readonly appOrigin: string;
  readonly remoteIp: () => Promise<string | null>;
};

async function authThrottle(deps: AuthActionsDeps, email?: string): Promise<ActionError | null> {
  try {
    const ip = await deps.remoteIp();
    const blocked = { code: 'kernel.rate_limited', message: 'Too many requests. Please try again later.' };
    const decision = await deps.rateLimiter.consume('auth', `ip:${ip ?? 'unknown'}`, RATE_LIMITS.auth);
    if (!decision.allowed) return blocked;
    if (email) {
      const key = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
      const account = await deps.rateLimiter.consume('auth-account', key, { limit: 12, windowSeconds: 60 });
      if (!account.allowed) return blocked;
    }
    return null;
  } catch (error) {
    return toActionError(error);
  }
}
async function writeSession(deps: AuthActionsDeps, session: AuthSession): Promise<void> {
  const store = await deps.cookies();
  writeSessionCookies(store, session, { now: deps.now(), secure: deps.secureCookies });
}
export async function signInWithPassword(
  deps: AuthActionsDeps,
  input: SignInWithPasswordRequest,
): Promise<AuthActionResult> {
  const parsed = parseActionInput(signInWithPasswordRequest, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  const limit = await authThrottle(deps, parsed.data.email);
  if (limit) return { ok: false, error: limit };
  try {
    const session = await deps.identity.signInWithPassword(parsed.data);
    await writeSession(deps, session);
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
export async function signUpWithPassword(
  deps: AuthActionsDeps,
  input: SignUpWithPasswordRequest,
): Promise<AuthActionResult> {
  const parsed = parseActionInput(signUpWithPasswordRequest, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  const limit = await authThrottle(deps, parsed.data.email);
  if (limit) return { ok: false, error: limit };
  try {
    const session = await deps.identity.signUpWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
      humanVerificationToken: parsed.data.humanVerificationToken,
      remoteIp: await deps.remoteIp(),
    });
    await writeSession(deps, session);
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
export async function signOut(deps: AuthActionsDeps): Promise<AuthActionResult> {
  const store = await deps.cookies();
  const accessToken = store.get(SESSION_COOKIE_NAME)?.value ?? null;
  clearSessionCookies(store);
  if (!accessToken) return { ok: true, data: undefined };
  try {
    await deps.identity.signOut(accessToken);
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
export async function requestPasswordReset(
  deps: AuthActionsDeps,
  input: RequestPasswordResetRequest,
): Promise<AuthActionResult> {
  const parsed = parseActionInput(requestPasswordResetRequest, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  const limit = await authThrottle(deps, parsed.data.email);
  if (limit) return { ok: false, error: limit };
  try {
    await deps.identity.requestPasswordReset({
      email: parsed.data.email,
      redirectTo: new URL('/reset-password', deps.appOrigin).toString(),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
export async function completePasswordReset(
  deps: AuthActionsDeps,
  input: CompletePasswordResetRequest,
): Promise<AuthActionResult> {
  const parsed = parseActionInput(completePasswordResetRequest, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  const limit = await authThrottle(deps);
  if (limit) return { ok: false, error: limit };
  try {
    const session = await deps.identity.verifyPasswordRecovery(parsed.data.tokenHash);
    await deps.identity.completePasswordReset({
      accessToken: session.accessToken,
      newPassword: parsed.data.newPassword,
    });
    await writeSession(deps, session);
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
export async function beginOAuthSignIn(
  deps: AuthActionsDeps,
  input: unknown,
): Promise<
  AuthActionResult<{
    readonly url: string;
  }>
> {
  const parsed = parseActionInput(beginOAuthSignInRequest, input);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  const limit = await authThrottle(deps);
  if (limit) return { ok: false, error: limit };
  const { verifier, challenge } = generatePkcePair();
  const store = await deps.cookies();
  store.set(OAUTH_VERIFIER_COOKIE_NAME, verifier, oauthVerifierCookieAttributes(deps.secureCookies));
  const next = safeOAuthNext(parsed.data.next);
  if (next) store.set(OAUTH_NEXT_COOKIE_NAME, next, oauthNextCookieAttributes(deps.secureCookies));
  const { url } = deps.identity.beginOAuthSignIn({
    provider: parsed.data.provider,
    redirectTo: new URL(OAUTH_CALLBACK_PATH, deps.appOrigin).toString(),
    codeChallenge: challenge,
  });
  return { ok: true, data: { url } };
}
