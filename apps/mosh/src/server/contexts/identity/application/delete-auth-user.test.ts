import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeDeleteAuthUser } from './delete-auth-user';
import { fakeAuthProvider } from './testing/fakes';
describe('deleteAuthUser', () => {
  it('deletes the account at the auth provider', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-1' as UserId;
    await makeDeleteAuthUser({ auth })(userId);
    expect(auth.deleted).toEqual([userId]);
  });
});
