import { describe, expect, it } from 'vitest';
import { makeRequestPasswordReset } from './request-password-reset';
import { fakeAuthProvider } from './testing/fakes';
describe('requestPasswordReset', () => {
  it('asks the auth provider to send the recovery email', async () => {
    const auth = fakeAuthProvider();
    await makeRequestPasswordReset({ auth })({
      email: 'a@example.com',
      redirectTo: 'https://phottly.example/auth/callback',
    });
    expect(auth.passwordResetsRequested).toEqual([
      { email: 'a@example.com', redirectTo: 'https://phottly.example/auth/callback' },
    ]);
  });
});
