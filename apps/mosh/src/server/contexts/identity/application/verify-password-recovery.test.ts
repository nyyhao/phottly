import { describe, expect, it } from 'vitest';
import { makeVerifyPasswordRecovery } from './verify-password-recovery';
import { fakeAuthProvider } from './testing/fakes';
describe('verifyPasswordRecovery', () => {
  it('turns a recovery token hash into a session', async () => {
    const auth = fakeAuthProvider();
    const session = await makeVerifyPasswordRecovery({ auth })('token-hash-abc');
    expect(auth.sessions.has(session.accessToken)).toBe(true);
  });
});
