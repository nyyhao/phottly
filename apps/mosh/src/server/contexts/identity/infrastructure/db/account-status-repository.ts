import { sql } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { AccountStatusRepository } from '../../application/ports';
const DEFAULT_TTL_MS = 60000;
const MAX_CACHE_ENTRIES = 10000;
export function createAccountStatusRepository(
  db: Database,
  options: {
    readonly ttlMs?: number;
    readonly now?: () => number;
  } = {},
): AccountStatusRepository {
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const now = options.now ?? Date.now;
  const cache = new Map<
    UserId,
    {
      readonly active: boolean;
      readonly expiresAt: number;
    }
  >();
  return {
    async isActive(userId) {
      const cached = cache.get(userId);
      if (cached && cached.expiresAt > now()) return cached.active;
      const result = await db.execute<{
        exists: boolean;
      }>(sql`
        select exists(
          select 1 from auth.users
          where id = ${userId}
            and deleted_at is null
            and (banned_until is null or banned_until <= now())
        ) as exists
      `);
      const active = result.rows[0]?.exists === true;
      if (cache.size >= MAX_CACHE_ENTRIES) cache.clear();
      cache.set(userId, { active, expiresAt: now() + ttlMs });
      return active;
    },
  };
}
