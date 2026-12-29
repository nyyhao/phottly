import { describe, expect, it } from 'vitest';
import { fakeAuthProvider } from './testing/fakes';
import { makeVerifySession } from './verify-session';
describe('verifySession', () => {
  it('returns the verified session for a token a real sign-in issued', async () => {
    const auth = fakeAuthProvider();
    const session = await auth.signInWithPassword('a@example.com', 'x');
    const verified = await makeVerifySession({ auth })(session.accessToken);
    expect(verified).toMatchObject({ userId: session.userId });
  });
  it('returns null for a token nobody issued', async () => {
    const auth = fakeAuthProvider();
    expect(await makeVerifySession({ auth })('forged-token')).toBeNull();
  });
});
