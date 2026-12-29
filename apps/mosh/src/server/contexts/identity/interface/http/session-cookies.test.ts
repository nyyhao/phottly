import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import type { AuthSession } from '../../application/ports';
import {
  clearSessionCookies,
  type CookieAttributes,
  readSessionCookies,
  REFRESH_COOKIE_MAX_AGE_SECONDS,
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  writeSessionCookies,
} from './session-cookies';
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
function session(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    userId: 'user-1' as UserId,
    accessToken: 'access-token-abc',
    refreshToken: 'refresh-token-abc',
    expiresAt: new Date('2026-01-01T01:00:00.000Z'),
    ...overrides,
  };
}
describe('writeSessionCookies', () => {
  it('sets the access cookie under the existing session cookie name and the refresh cookie under its own name', () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session(), { now: new Date('2026-01-01T00:00:00.000Z'), secure: true });
    expect(store.sets).toHaveLength(2);
    expect(store.sets[0]).toMatchObject({ name: SESSION_COOKIE_NAME, value: 'access-token-abc' });
    expect(store.sets[1]).toMatchObject({ name: REFRESH_COOKIE_NAME, value: 'refresh-token-abc' });
  });
  it('sets HttpOnly, SameSite=Lax and Path=/ on both cookies, and Secure when told to', () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session(), { now: new Date('2026-01-01T00:00:00.000Z'), secure: true });
    for (const { options } of store.sets) {
      expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
    }
  });
  it('leaves Secure off when told the environment is development', () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session(), { now: new Date('2026-01-01T00:00:00.000Z'), secure: false });
    for (const { options } of store.sets) {
      expect(options.secure).toBe(false);
    }
  });
  it("derives the access cookie's maxAge from how many seconds remain until expiresAt", () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session({ expiresAt: new Date('2026-01-01T01:00:00.000Z') }), {
      now: new Date('2026-01-01T00:00:00.000Z'),
      secure: true,
    });
    expect(store.sets[0]?.options.maxAge).toBe(3600);
  });
  it('floors an already-expired session at maxAge 0 instead of going negative', () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session({ expiresAt: new Date('2025-12-31T23:00:00.000Z') }), {
      now: new Date('2026-01-01T00:00:00.000Z'),
      secure: true,
    });
    expect(store.sets[0]?.options.maxAge).toBe(0);
  });
  it("gives the refresh cookie the fixed long-lived maxAge, independent of the session's own expiry", () => {
    const store = fakeCookieStore();
    writeSessionCookies(store, session(), { now: new Date('2026-01-01T00:00:00.000Z'), secure: true });
    expect(store.sets[1]?.options.maxAge).toBe(REFRESH_COOKIE_MAX_AGE_SECONDS);
  });
});
describe('clearSessionCookies', () => {
  it('deletes both cookies by name', () => {
    const store = fakeCookieStore({ [SESSION_COOKIE_NAME]: 'x', [REFRESH_COOKIE_NAME]: 'y' });
    clearSessionCookies(store);
    expect(store.deletions).toEqual([SESSION_COOKIE_NAME, REFRESH_COOKIE_NAME]);
  });
});
describe('readSessionCookies', () => {
  it('reads both cookies when present', () => {
    const store = fakeCookieStore({ [SESSION_COOKIE_NAME]: 'access-x', [REFRESH_COOKIE_NAME]: 'refresh-y' });
    expect(readSessionCookies(store)).toEqual({ accessToken: 'access-x', refreshToken: 'refresh-y' });
  });
  it('returns null for each cookie that is missing', () => {
    const store = fakeCookieStore();
    expect(readSessionCookies(store)).toEqual({ accessToken: null, refreshToken: null });
  });
});
