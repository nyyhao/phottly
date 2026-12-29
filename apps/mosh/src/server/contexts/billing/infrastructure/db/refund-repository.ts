import { and, eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { Refund, RefundRepository } from '../../application/ports';
import { alreadyRecorded } from '../../domain/errors';
import type { Provider } from '../../domain/vocabulary';
import { refunds } from './schema';
export function createRefundRepository(db: Database): RefundRepository {
  return {
    async insert(tx: Transaction, refund: Refund) {
      try {
        await toDbTransaction(tx).insert(refunds).values(toRow(refund));
      } catch (error) {
        if (isUniqueViolation(error, 'refunds_provider_refund_id_key')) throw alreadyRecorded('refund');
        throw error;
      }
    },
    async getByProviderRefundId(provider: Provider, providerRefundId: string, tx?: Transaction) {
      const [row] = await executorFor(db, tx)
        .select()
        .from(refunds)
        .where(and(eq(refunds.provider, provider), eq(refunds.providerRefundId, providerRefundId)));
      return row ? toRefund(row) : null;
    },
  };
}
type RefundRow = typeof refunds.$inferSelect;
function toRefund(row: RefundRow): Refund {
  return {
    id: row.id,
    userId: row.userId as UserId,
    provider: row.provider,
    providerRefundId: row.providerRefundId,
    kind: row.kind,
    purchaseId: row.purchaseId,
    subscriptionId: row.subscriptionId,
    amountMinor: row.amountMinor,
    currency: row.currency,
    creditsRequested: row.creditsRequested,
    creditsClawedBack: row.creditsClawedBack,
    clawbackEntryId: row.clawbackEntryId as LedgerEntryId | null,
    reason: row.reason,
    createdAt: row.createdAt,
  };
}
function toRow(refund: Refund): typeof refunds.$inferInsert {
  return {
    id: refund.id,
    userId: refund.userId,
    provider: refund.provider,
    providerRefundId: refund.providerRefundId,
    kind: refund.kind,
    purchaseId: refund.purchaseId,
    subscriptionId: refund.subscriptionId,
    amountMinor: refund.amountMinor,
    currency: refund.currency,
    creditsRequested: refund.creditsRequested,
    creditsClawedBack: refund.creditsClawedBack,
    clawbackEntryId: refund.clawbackEntryId,
    reason: refund.reason,
    createdAt: refund.createdAt,
  };
}
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
