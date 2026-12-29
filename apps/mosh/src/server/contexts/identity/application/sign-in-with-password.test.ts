import { describe, expect, it } from 'vitest';
import { makeSignInWithPassword } from './sign-in-with-password';
import { fakeAuthProvider } from './testing/fakes';
describe('signInWithPassword', () => {
  it('returns the session the auth provider issues', async () => {
    const auth = fakeAuthProvider();
    const signIn = makeSignInWithPassword({ auth });
    const session = await signIn({ email: 'a@example.com', password: 'x' });
    expect(session.userId).toBeTruthy();
    expect(auth.sessions.has(session.accessToken)).toBe(true);
  });
});
