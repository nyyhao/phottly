import { eq } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { RoleRepository } from '../../application/ports';
import { DEFAULT_ROLE } from '../../domain/vocabulary';
import { userRoles } from './schema';
export function createRoleRepository(db: Database): RoleRepository {
  return {
    async getRole(userId: UserId) {
      const [row] = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
      return row?.role ?? DEFAULT_ROLE;
    },
    async setRole(tx, userId, role, grantedBy) {
      const executor = toDbTransaction(tx);
      if (role === DEFAULT_ROLE) {
        await executor.delete(userRoles).where(eq(userRoles.userId, userId));
        return;
      }
      await executor
        .insert(userRoles)
        .values({ userId, role, grantedBy })
        .onConflictDoUpdate({ target: userRoles.userId, set: { role, grantedBy } });
    },
  };
}
