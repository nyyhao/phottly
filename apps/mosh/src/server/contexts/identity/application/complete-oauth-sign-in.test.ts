import { describe, expect, it } from 'vitest';
import { makeCompleteOAuthSignIn } from './complete-oauth-sign-in';
import { fakeAuthProvider } from './testing/fakes';
describe('completeOAuthSignIn', () => {
  it('exchanges the code and verifier for a session', async () => {
    const auth = fakeAuthProvider();
    const session = await makeCompleteOAuthSignIn({ auth })({ code: 'auth-code', codeVerifier: 'verifier' });
    expect(auth.sessions.has(session.accessToken)).toBe(true);
  });
});
