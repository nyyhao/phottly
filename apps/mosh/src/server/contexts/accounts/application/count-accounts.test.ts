import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeCountAccounts } from './count-accounts';
import { inMemoryProfiles } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('countAccounts', () => {
  it('refuses a non-admin actor', async () => {
    const countAccounts = makeCountAccounts({ profiles: inMemoryProfiles() });
    await expect(countAccounts(member)).rejects.toMatchObject({ code: 'accounts.admin_required' });
  });
  it('counts every account for an admin', async () => {
    const profiles = inMemoryProfiles();
    await profiles.ensure({} as never, 'user-1' as UserId);
    await profiles.ensure({} as never, 'user-2' as UserId);
    await profiles.ensure({} as never, 'user-3' as UserId);
    const countAccounts = makeCountAccounts({ profiles });
    await expect(countAccounts(admin)).resolves.toBe(3);
  });
});
