import { and, eq, inArray } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { PushToken, PushTokensRepository } from '../../application/ports';
import { pushTokens } from './schema';
export function createPushTokensRepository(db: Database): PushTokensRepository {
  return {
    async upsert(tx, token) {
      const executor = toDbTransaction(tx);
      await executor
        .insert(pushTokens)
        .values(tokenRow(token))
        .onConflictDoUpdate({
          target: [pushTokens.userId, pushTokens.token],
          set: { deviceName: token.deviceName, lastRegisteredAt: token.lastRegisteredAt },
        });
    },
    async listForUser(userId: UserId) {
      const rows = await db.select().from(pushTokens).where(eq(pushTokens.userId, userId));
      return rows.map(toPushToken);
    },
    async remove(tx, userId, tokens) {
      if (tokens.length === 0) return;
      const executor = toDbTransaction(tx);
      await executor
        .delete(pushTokens)
        .where(and(eq(pushTokens.userId, userId), inArray(pushTokens.token, [...tokens])));
    },
    async removeAllForUser(tx, userId) {
      const executor = toDbTransaction(tx);
      await executor.delete(pushTokens).where(eq(pushTokens.userId, userId));
    },
  };
}
type PushTokenRow = typeof pushTokens.$inferSelect;
function toPushToken(row: PushTokenRow): PushToken {
  return {
    id: row.id,
    userId: row.userId as UserId,
    token: row.token,
    platform: row.platform,
    deviceName: row.deviceName,
    createdAt: row.createdAt,
    lastRegisteredAt: row.lastRegisteredAt,
  };
}
function tokenRow(token: PushToken): typeof pushTokens.$inferInsert {
  return {
    id: token.id,
    userId: token.userId,
    token: token.token,
    platform: token.platform,
    deviceName: token.deviceName,
    createdAt: token.createdAt,
    lastRegisteredAt: token.lastRegisteredAt,
  };
}
