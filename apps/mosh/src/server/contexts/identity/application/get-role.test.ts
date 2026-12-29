import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeGetRole } from './get-role';
import { inMemoryRoles } from './testing/fakes';
describe('getRole', () => {
  it('defaults to member when no row exists', async () => {
    const roles = inMemoryRoles();
    expect(await makeGetRole({ roles })('nobody' as UserId)).toBe('member');
  });
  it('returns the stored role', async () => {
    const roles = inMemoryRoles();
    const userId = 'user-1' as UserId;
    await roles.setRole({} as Transaction, userId, 'admin', userId);
    expect(await makeGetRole({ roles })(userId)).toBe('admin');
  });
});
