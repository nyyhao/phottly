import { describe, expect, it } from 'vitest';
import { makeCompletePasswordReset } from './complete-password-reset';
import { fakeAuthProvider } from './testing/fakes';
describe('completePasswordReset', () => {
  it('updates the password on the session the access token belongs to', async () => {
    const auth = fakeAuthProvider();
    const session = await auth.verifyRecoveryOtp('token-hash');
    await makeCompletePasswordReset({ auth })({
      accessToken: session.accessToken,
      newPassword: 'new-correct-horse-9',
    });
    expect(auth.passwordsUpdated).toEqual([
      { accessToken: session.accessToken, newPassword: 'new-correct-horse-9' },
    ]);
  });
});
