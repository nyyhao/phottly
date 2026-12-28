import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { configuration, paidMode, studioMode } from '@phottly/saas/config';
import { memberFor, revoke } from '@phottly/saas/accounts';
import { ServiceError } from '@phottly/saas/database';
import { NextResponse, type NextRequest } from 'next/server';
import { providerIds, providers, type Provider } from '@/lib/catalog';
import type { Job, Session } from '@/lib/studio';
import { StudioError, invalid } from './errors';
import { library } from './store';

const cookie = 'phottly-session';
export const accountCookie = 'phottly-account';
const lifetime = 7 * 24 * 60 * 60;
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

export function checkOrigin(request: NextRequest) {
  const configured = process.env.PHOTTLY_ORIGIN?.trim();
  const host = request.headers.get('host');
  if (!host || /[\s/@\\?#]/.test(host)) throw forbidden();
  const local = URL.canParse('http://' + host) && loopback.has(new URL('http://' + host).hostname);
  const production = process.env.NODE_ENV === 'production';
  if (!configured && (!local || production)) return null;
  const raw = configured || 'http://' + host;
  if (!URL.canParse(raw)) return null;
  const origin = new URL(raw);
  if (
    !['https:', 'http:'].includes(origin.protocol) ||
    origin.pathname !== '/' ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash
  )
    return null;
  if (origin.protocol !== 'https:' && !loopback.has(origin.hostname)) return null;
  const from = request.headers.get('origin');
  if (origin.host !== host || (from && from !== origin.origin)) throw forbidden();
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw forbidden();
  if (!['GET', 'HEAD'].includes(request.method) && (!from || request.headers.get('x-phottly') !== 'studio'))
    throw forbidden();
  if (paidMode()) return configured ? { password: null, secure: origin.protocol === 'https:' } : null;
  if (!studioMode()) return null;
  const password = process.env.PHOTTLY_PASSWORD;
  if (!password && !production && local) return { password: null, secure: false };
  if (!password || password.trim().length < 20 || password.length > 512) return null;
  return { password, secure: origin.protocol === 'https:' };
}

function forbidden() {
  return new StudioError(403, 'Request origin is not allowed. Check PHOTTLY_ORIGIN.');
}
function digest(token: string, password: string) {
  return createHmac('sha256', password).update(token).digest('hex');
}
function validSession(request: NextRequest, password: string) {
  const token = request.cookies.get(cookie)?.value;
  return (
    !!token &&
    !!library()
      .db.prepare('SELECT 1 FROM sessions WHERE digest=? AND expires>?')
      .get(digest(token, password), Date.now())
  );
}
export function session(request: NextRequest): Session {
  const config = checkOrigin(request);
  if (paidMode()) {
    const setup: Session = {
      access: 'setup',
      password: false,
      connected: [],
      moderation: false,
      saas: { signup: 'closed' },
    };
    if (!config) return setup;
    try {
      const options = configuration();
      const member = memberFor(library(options).db, options, request.cookies.get(accountCookie)?.value);
      return {
        access: member ? 'open' : 'locked',
        password: false,
        saas: { signup: options.signup, member, rates: member ? options.rates : undefined },
        connected:
          member && !member.suspended
            ? providerIds.filter((id) => !!process.env[providers[id].key]?.trim())
            : [],
        moderation: !!member && !!process.env.PHOTTLY_MODERATION_URL,
      };
    } catch (error) {
      if (error instanceof ServiceError && error.status === 503) return setup;
      throw error;
    }
  }
  const access = !config
    ? 'setup'
    : config.password && !validSession(request, config.password)
      ? 'locked'
      : 'open';
  return {
    access,
    password: !!config?.password,
    connected: access === 'open' ? providerIds.filter((id) => !!process.env[providers[id].key]?.trim()) : [],
    moderation: access === 'open' && !!process.env.PHOTTLY_MODERATION_URL,
  };
}
export function authorize(request: NextRequest) {
  const { access, saas } = session(request);
  if (access !== 'open') throw new StudioError(401, 'Unlock the studio to continue.');
  if (!saas) return library();
  const { member, rates } = saas;
  if (!member || !rates) throw new StudioError(401, 'Sign in to continue.');
  if (member.suspended) throw new StudioError(403, 'Studio access is paused.');
  checkAccount(request, member.id);
  return library().forMember({ account: member.id, rates });
}

// Prevent an old tab submitting a draft or purchase under a newly signed-in account.
export function checkAccount(request: NextRequest, id: string) {
  if (
    request.headers.get('x-phottly-account') !== id &&
    (!['HEAD', 'GET'].includes(request.method) || request.headers.has('x-phottly-account'))
  )
    throw new StudioError(401, 'Your account changed. Sign in again.');
}
function hash(value: string) {
  return createHash('sha256').update(value).digest();
}
export function login(request: NextRequest, password: string) {
  const config = checkOrigin(request);
  if (!config?.password) throw forbidden();
  const { db } = library();
  const now = Date.now();
  db.prepare('DELETE FROM attempts WHERE time<?').run(now - 60_000);
  if (Number(db.prepare('SELECT count(*) AS n FROM attempts').get()?.n) >= 8)
    throw new StudioError(429, 'Too many attempts. Try again in a minute.');
  if (!timingSafeEqual(hash(password), hash(config.password))) {
    db.prepare('INSERT INTO attempts VALUES(?)').run(now);
    throw new StudioError(401, 'Incorrect studio password.');
  }
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(now);
  db.prepare('INSERT INTO sessions VALUES(?,?)').run(digest(token, config.password), now + lifetime * 1000);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.secure,
    maxAge: lifetime,
    path: '/',
  });
  return response;
}
export function logout(request: NextRequest) {
  const config = checkOrigin(request);
  if (!config) throw forbidden();
  if (paidMode()) {
    revoke(library().db, configuration(), request.cookies.get(accountCookie)?.value);
    const result = NextResponse.json({ ok: true });
    result.cookies.set(accountCookie, '', {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.secure,
      maxAge: 0,
      path: '/',
    });
    return result;
  }
  const token = request.cookies.get(cookie)?.value;
  if (token && config.password)
    library().db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(token, config.password));
  const result = NextResponse.json({ ok: true });
  result.cookies.set(cookie, '', {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.secure,
    maxAge: 0,
    path: '/',
  });
  return result;
}
export function credential(request: NextRequest, id: Provider, source?: Job['keySource']) {
  const supplied = request.headers.get('x-provider-key')?.trim();
  if (paidMode() && (supplied || source === 'tab'))
    throw new StudioError(403, 'This workspace uses managed provider keys.');
  const keySource = source ?? (supplied ? 'tab' : 'server');
  const key = keySource === 'tab' ? supplied : process.env[providers[id].key]?.trim();
  if (!key)
    throw new StudioError(
      409,
      paidMode() ? 'That provider is unavailable.' : `Connect ${providers[id].name} to continue.`,
    );
  if (!/^[!-~]{1,2048}$/.test(key)) invalid('Invalid API key format.');
  return { key, keySource };
}
