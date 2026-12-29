import { describe, expect, it } from 'vitest';
import { makeRefreshSession } from './refresh-session';
import { fakeAuthProvider, unavailableAuthProvider } from './testing/fakes';
describe('refreshSession', () => {
  it('exchanges a valid refresh token for a new session', async () => {
    const auth = fakeAuthProvider();
    const original = await auth.signInWithPassword('a@example.com', 'x');
    const refreshed = await makeRefreshSession({ auth })(original.refreshToken);
    expect(refreshed.userId).toBe(original.userId);
    expect(refreshed.accessToken).not.toBe(original.accessToken);
    expect(refreshed.refreshToken).not.toBe(original.refreshToken);
  });
  it('rejects a token nobody issued with identity.session_invalid', async () => {
    const auth = fakeAuthProvider();
    await expect(makeRefreshSession({ auth })('forged-refresh-token')).rejects.toMatchObject({
      code: 'identity.session_invalid',
    });
  });
  it('rejects a refresh token that was already rotated out', async () => {
    const auth = fakeAuthProvider();
    const original = await auth.signInWithPassword('a@example.com', 'x');
    await makeRefreshSession({ auth })(original.refreshToken);
    await expect(makeRefreshSession({ auth })(original.refreshToken)).rejects.toMatchObject({
      code: 'identity.session_invalid',
    });
  });
  it('propagates an unreachable auth provider', async () => {
    await expect(makeRefreshSession({ auth: unavailableAuthProvider() })('any-token')).rejects.toThrow();
  });
});
