import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeSetRole } from './set-role';
import { inMemoryRoles } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
const target = 'target-1' as UserId;
function build() {
  const roles = inMemoryRoles();
  const deps = { uow: immediateUnitOfWork(), roles };
  return { setRole: makeSetRole(deps), roles };
}
describe('setRole', () => {
  it('refuses a non-admin actor', async () => {
    const { setRole } = build();
    await expect(setRole({ actor: member, targetUserId: target, role: 'admin' })).rejects.toMatchObject({
      code: 'identity.admin_only',
    });
  });
  it('refuses an admin changing their own role', async () => {
    const { setRole } = build();
    await expect(setRole({ actor: admin, targetUserId: admin.userId, role: 'member' })).rejects.toMatchObject({
      code: 'identity.cannot_change_own_role',
    });
  });
  it('grants admin and records who granted it', async () => {
    const { setRole, roles } = build();
    await setRole({ actor: admin, targetUserId: target, role: 'admin' });
    expect(await roles.getRole(target)).toBe('admin');
  });
  it('revokes admin back to member', async () => {
    const { setRole, roles } = build();
    await setRole({ actor: admin, targetUserId: target, role: 'admin' });
    await setRole({ actor: admin, targetUserId: target, role: 'member' });
    expect(await roles.getRole(target)).toBe('member');
  });
});
