import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeFindAccountByEmail } from './find-account-by-email';
import { fakeAuthProvider } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('findAccountByEmail', () => {
  it('is admin-only', async () => {
    const auth = fakeAuthProvider();
    await expect(makeFindAccountByEmail({ auth })(member, 'a@b.co')).rejects.toMatchObject({
      code: 'identity.admin_only',
    });
  });
  it('resolves an exact address to the account id', async () => {
    const auth = fakeAuthProvider();
    const userId = 'user-7' as UserId;
    auth.emails.set(userId, 'person@example.com');
    await expect(makeFindAccountByEmail({ auth })(admin, '  Person@Example.COM ')).resolves.toBe(userId);
  });
  it('returns null when no account carries the address', async () => {
    const auth = fakeAuthProvider();
    auth.emails.set('user-8' as UserId, 'other@example.com');
    await expect(makeFindAccountByEmail({ auth })(admin, 'person@example.com')).resolves.toBeNull();
  });
});
