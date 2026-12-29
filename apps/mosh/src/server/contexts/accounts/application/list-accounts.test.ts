import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeListAccounts } from './list-accounts';
import { inMemoryProfiles } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('listAccounts', () => {
  it('refuses a non-admin actor', async () => {
    const listAccounts = makeListAccounts({ profiles: inMemoryProfiles() });
    await expect(listAccounts(member, { limit: 10 })).rejects.toMatchObject({ code: 'accounts.admin_required' });
  });
  it('returns every account for an admin', async () => {
    const profiles = inMemoryProfiles();
    await profiles.ensure({} as never, 'user-1' as UserId);
    await profiles.ensure({} as never, 'user-2' as UserId);
    const listAccounts = makeListAccounts({ profiles });
    const page = await listAccounts(admin, { limit: 10 });
    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
  });
});
