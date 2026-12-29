import { describe, expect, it } from 'vitest';
import { makeSignOut } from './sign-out';
import { fakeAuthProvider } from './testing/fakes';
describe('signOut', () => {
  it('ends the session the token belongs to', async () => {
    const auth = fakeAuthProvider();
    const session = await auth.signInWithPassword('a@example.com', 'x');
    await makeSignOut({ auth })(session.accessToken);
    expect(auth.sessions.has(session.accessToken)).toBe(false);
  });
});
