import { and, isNotNull, lte, or } from 'drizzle-orm';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { EvidenceRepository } from '../../application/ports';
import { evidence } from './schema';
const DAY_MS = 24 * 60 * 60 * 1000;
export function createEvidenceRepository(_db: Database): EvidenceRepository {
  return {
    async insert(tx, item) {
      const executor = toDbTransaction(tx);
      await executor.insert(evidence).values({
        id: item.id,
        subjectUserId: item.subjectUserId,
        emailHmac: item.emailHmac,
        email: item.email,
        severity: item.severity,
        reason: item.reason,
        category: item.category,
        promptExcerpt: item.promptExcerpt,
        matchedTerms: item.matchedTerms ? [...item.matchedTerms] : null,
        evidence: item.evidence,
        holdBasis: item.holdBasis,
        holdExpiresAt: item.holdExpiresAt,
        reviewDueAt: item.reviewDueAt,
        releasedAt: item.releasedAt,
        releasedBy: item.releasedBy,
        releaseNote: item.releaseNote,
        capturedAt: item.capturedAt,
        capturedReason: item.capturedReason,
      });
    },
    async purgeExpired(tx, now, releasedRetentionDays) {
      const executor = toDbTransaction(tx);
      const releasedCutoff = new Date(now.getTime() - releasedRetentionDays * DAY_MS);
      const deleted = await executor
        .delete(evidence)
        .where(
          or(
            lte(evidence.holdExpiresAt, now),
            and(isNotNull(evidence.releasedAt), lte(evidence.releasedAt, releasedCutoff)),
          ),
        )
        .returning({ id: evidence.id });
      return deleted.length;
    },
  };
}
