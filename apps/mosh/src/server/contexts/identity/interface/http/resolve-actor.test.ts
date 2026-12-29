import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { makeResolveActor } from '../../application/resolve-actor';
import { fakeAuthProvider, inMemoryAccountStatus, inMemoryRoles } from '../../application/testing/fakes';
import { createHttpResolveActor, SESSION_COOKIE_NAME } from './resolve-actor';
function request(
  init: {
    authorization?: string;
    cookie?: string;
  } = {},
): NextRequest {
  const headers: Record<string, string> = {};
  if (init.authorization) headers.authorization = init.authorization;
  if (init.cookie) headers.cookie = init.cookie;
  return new NextRequest(new URL('http://localhost/api/v1/me'), { headers });
}
function build() {
  const auth = fakeAuthProvider();
  const roles = inMemoryRoles();
  const accountStatus = inMemoryAccountStatus();
  const resolveActor = makeResolveActor({ auth, roles, accountStatus });
  return { httpResolveActor: createHttpResolveActor(resolveActor), auth };
}
describe('createHttpResolveActor', () => {
  it('returns null with no bearer header and no cookie', async () => {
    const { httpResolveActor } = build();
    expect(await httpResolveActor(request())).toBeNull();
  });
  it('resolves from a bearer header', async () => {
    const { httpResolveActor, auth } = build();
    const session = await auth.signInWithPassword('mobile@example.com', 'x');
    const actor = await httpResolveActor(request({ authorization: `Bearer ${session.accessToken}` }));
    expect(actor).toMatchObject({ kind: 'user', userId: session.userId });
  });
  it('resolves from the session cookie when there is no bearer header', async () => {
    const { httpResolveActor, auth } = build();
    const session = await auth.signInWithPassword('web@example.com', 'x');
    const actor = await httpResolveActor(request({ cookie: `${SESSION_COOKIE_NAME}=${session.accessToken}` }));
    expect(actor).toMatchObject({ kind: 'user', userId: session.userId });
  });
  it('prefers the bearer header over the cookie when both are present', async () => {
    const { httpResolveActor, auth } = build();
    const bearerSession = await auth.signInWithPassword('bearer@example.com', 'x');
    const cookieSession = await auth.signInWithPassword('cookie@example.com', 'x');
    const actor = await httpResolveActor(
      request({
        authorization: `Bearer ${bearerSession.accessToken}`,
        cookie: `${SESSION_COOKIE_NAME}=${cookieSession.accessToken}`,
      }),
    );
    expect(actor?.userId).toBe(bearerSession.userId);
  });
  it('returns null for a token nobody issued', async () => {
    const { httpResolveActor } = build();
    expect(await httpResolveActor(request({ authorization: 'Bearer forged-token' }))).toBeNull();
  });
  it('ignores a non-Bearer authorization header and falls back to the cookie', async () => {
    const { httpResolveActor, auth } = build();
    const session = await auth.signInWithPassword('basic@example.com', 'x');
    const actor = await httpResolveActor(
      request({ authorization: 'Basic dXNlcjpwYXNz', cookie: `${SESSION_COOKIE_NAME}=${session.accessToken}` }),
    );
    expect(actor?.userId).toBe(session.userId);
  });
});
