import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import { makeResolveActor } from './resolve-actor';
import { fakeAuthProvider, inMemoryAccountStatus, inMemoryRoles } from './testing/fakes';
function build() {
  const auth = fakeAuthProvider();
  const roles = inMemoryRoles();
  const accountStatus = inMemoryAccountStatus();
  return { resolveActor: makeResolveActor({ auth, roles, accountStatus }), auth, roles, accountStatus };
}
describe('resolveActor', () => {
  it('returns null for no credentials', async () => {
    const { resolveActor } = build();
    expect(await resolveActor(null)).toBeNull();
  });
  it('returns null for a token the auth provider does not recognize', async () => {
    const { resolveActor } = build();
    expect(await resolveActor({ accessToken: 'a token nobody issued' })).toBeNull();
  });
  it('resolves a valid session to a member actor by default', async () => {
    const { resolveActor, auth } = build();
    const session = await auth.signInWithPassword('member@example.com', 'x');
    expect(await resolveActor({ accessToken: session.accessToken })).toEqual({
      kind: 'user',
      userId: session.userId,
      isAdmin: false,
    });
  });
  it('resolves isAdmin true only when identity.user_roles says so', async () => {
    const { resolveActor, auth, roles } = build();
    const session = await auth.signInWithPassword('admin@example.com', 'x');
    await roles.setRole({} as Transaction, session.userId, 'admin', session.userId);
    expect(await resolveActor({ accessToken: session.accessToken })).toEqual({
      kind: 'user',
      userId: session.userId,
      isAdmin: true,
    });
  });
  it('a forged role claim never grants admin: an ordinary session resolves to isAdmin false regardless of what the token claims', async () => {
    const { resolveActor, auth, roles } = build();
    const session = await auth.signInWithPassword('attacker@example.com', 'x');
    expect(roles.all().has(session.userId)).toBe(false);
    const actor = await resolveActor({ accessToken: session.accessToken });
    expect(actor?.isAdmin).toBe(false);
  });
  it('revoking admin is reflected on the next resolution (the role table, not the token, is authoritative)', async () => {
    const { resolveActor, auth, roles } = build();
    const session = await auth.signInWithPassword('formerly-admin@example.com', 'x');
    await roles.setRole({} as Transaction, session.userId, 'admin', session.userId);
    expect((await resolveActor({ accessToken: session.accessToken }))?.isAdmin).toBe(true);
    await roles.setRole({} as Transaction, session.userId, 'member', session.userId);
    expect((await resolveActor({ accessToken: session.accessToken }))?.isAdmin).toBe(false);
  });
  it('a signed-out token no longer resolves', async () => {
    const { resolveActor, auth } = build();
    const session = await auth.signInWithPassword('user@example.com', 'x');
    await auth.signOut(session.accessToken);
    expect(await resolveActor({ accessToken: session.accessToken })).toBeNull();
  });
  it('returns null once the account is deactivated even though the token is still valid', async () => {
    const { resolveActor, auth, accountStatus } = build();
    const session = await auth.signInWithPassword('soon-banned@example.com', 'x');
    expect(await resolveActor({ accessToken: session.accessToken })).not.toBeNull();
    accountStatus.deactivate(session.userId);
    expect(await resolveActor({ accessToken: session.accessToken })).toBeNull();
  });
  it('resolves again when the account becomes active once more (an unban)', async () => {
    const { resolveActor, auth, accountStatus } = build();
    const session = await auth.signInWithPassword('unbanned@example.com', 'x');
    accountStatus.deactivate(session.userId);
    expect(await resolveActor({ accessToken: session.accessToken })).toBeNull();
    accountStatus.activate(session.userId);
    expect(await resolveActor({ accessToken: session.accessToken })).not.toBeNull();
  });
  it('does not check account status for a token the provider already rejected', async () => {
    const { resolveActor, accountStatus } = build();
    expect(await resolveActor({ accessToken: 'a token nobody issued' })).toBeNull();
    expect(accountStatus.calls()).toBe(0);
  });
});
