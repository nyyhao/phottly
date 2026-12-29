import { and, eq, gt, inArray, isNull, lte, or } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { BlockedIdentity } from '../../domain/blocked-identity';
import type { BlockedIdentitiesRepository } from '../../application/ports';
import { blockedIdentities } from './schema';
type BlockedIdentityRow = typeof blockedIdentities.$inferSelect;
function toBlockedIdentity(row: BlockedIdentityRow): BlockedIdentity {
  return {
    id: row.id,
    kind: row.kind,
    identityHmac: row.identityHmac,
    reason: row.reason,
    severity: row.severity,
    permanent: row.permanent,
    expiresAt: row.expiresAt,
    originUserId: row.originUserId as UserId | null,
    evidenceId: row.evidenceId,
    createdAt: row.createdAt,
    liftedAt: row.liftedAt,
    liftedBy: row.liftedBy as UserId | null,
  };
}
export function createBlockedIdentitiesRepository(db: Database): BlockedIdentitiesRepository {
  return {
    async upsert(tx, block) {
      const executor = toDbTransaction(tx);
      await executor
        .insert(blockedIdentities)
        .values({
          id: block.id,
          kind: block.kind,
          identityHmac: block.identityHmac,
          reason: block.reason,
          severity: block.severity,
          permanent: block.permanent,
          expiresAt: block.expiresAt,
          originUserId: block.originUserId,
          evidenceId: block.evidenceId,
          createdAt: block.createdAt,
          liftedAt: block.liftedAt,
          liftedBy: block.liftedBy,
        })
        .onConflictDoUpdate({
          target: [blockedIdentities.kind, blockedIdentities.identityHmac],
          set: {
            reason: block.reason,
            severity: block.severity,
            permanent: block.permanent,
            expiresAt: block.expiresAt,
            originUserId: block.originUserId,
            evidenceId: block.evidenceId,
            liftedAt: block.liftedAt,
            liftedBy: block.liftedBy,
          },
        });
    },
    async findActive(hashes, now) {
      if (hashes.length === 0) return null;
      const ordered = [...hashes].sort((a) => (a.kind === 'email' ? -1 : 1));
      const rows = await db
        .select()
        .from(blockedIdentities)
        .where(
          and(
            inArray(
              blockedIdentities.identityHmac,
              ordered.map((candidate) => candidate.hmac),
            ),
            isNull(blockedIdentities.liftedAt),
            or(
              eq(blockedIdentities.permanent, true),
              isNull(blockedIdentities.expiresAt),
              gt(blockedIdentities.expiresAt, now),
            ),
          ),
        );
      for (const candidate of ordered) {
        const row = rows.find((entry) => entry.kind === candidate.kind && entry.identityHmac === candidate.hmac);
        if (row) return toBlockedIdentity(row);
      }
      return null;
    },
    async liftExpired(tx, now) {
      const executor = toDbTransaction(tx);
      const updated = await executor
        .update(blockedIdentities)
        .set({ liftedAt: now })
        .where(
          and(
            eq(blockedIdentities.permanent, false),
            isNull(blockedIdentities.liftedAt),
            lte(blockedIdentities.expiresAt, now),
          ),
        )
        .returning({ id: blockedIdentities.id });
      return updated.length;
    },
  };
}
