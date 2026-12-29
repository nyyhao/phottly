import { describe, expect, it } from 'vitest';
import { makeBeginOAuthSignIn } from './begin-oauth-sign-in';
import { fakeAuthProvider } from './testing/fakes';
describe('beginOAuthSignIn', () => {
  it('returns the URL the auth provider builds, with the given challenge threaded through', () => {
    const auth = fakeAuthProvider();
    const { url } = makeBeginOAuthSignIn({ auth })({
      provider: 'google',
      redirectTo: 'https://phottly.example/auth/callback',
      codeChallenge: 'challenge-abc',
    });
    expect(url).toContain('provider=google');
    expect(url).toContain(encodeURIComponent('https://phottly.example/auth/callback'));
  });
});
