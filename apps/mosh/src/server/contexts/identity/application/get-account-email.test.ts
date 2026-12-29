import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeGetAccountEmail } from './get-account-email';
import { fakeAuthProvider } from './testing/fakes';
describe('getAccountEmail', () => {
  it('reads the email the auth provider holds for the user', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-1' as UserId;
    auth.emails.set(userId, 'person@example.com');
    await expect(makeGetAccountEmail({ auth })(userId)).resolves.toBe('person@example.com');
  });
  it('returns null when the auth provider has no email on file', async () => {
    const auth = fakeAuthProvider();
    await expect(makeGetAccountEmail({ auth })('user-2' as UserId)).resolves.toBeNull();
  });
});
