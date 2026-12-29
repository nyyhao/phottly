import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeUnbanAuthUser } from './unban-auth-user';
import { fakeAuthProvider } from './testing/fakes';
describe('unbanAuthUser', () => {
  it('unbans at the auth provider', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-1' as UserId;
    await makeUnbanAuthUser({ auth })(userId);
    expect(auth.unbanned).toEqual([userId]);
  });
});
