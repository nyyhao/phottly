import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeGetAccountCreatedAt } from './get-account-created-at';
import { fakeAuthProvider } from './testing/fakes';
describe('getAccountCreatedAt', () => {
  it('reads the signup time the auth provider holds for the user', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-1' as UserId;
    const signedUpAt = new Date('2026-01-15T00:00:00Z');
    auth.createdAt.set(userId, signedUpAt);
    await expect(makeGetAccountCreatedAt({ auth })(userId)).resolves.toEqual(signedUpAt);
  });
});
