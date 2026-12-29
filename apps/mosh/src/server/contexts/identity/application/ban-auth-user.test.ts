import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeBanAuthUser } from './ban-auth-user';
import { fakeAuthProvider } from './testing/fakes';
describe('banAuthUser', () => {
  it('bans at the auth provider with the given options', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-1' as UserId;
    const until = new Date('2026-02-01T00:00:00Z');
    await makeBanAuthUser({ auth })(userId, { permanent: false, until });
    expect(auth.banned).toEqual([{ userId, permanent: false, until }]);
  });
});
