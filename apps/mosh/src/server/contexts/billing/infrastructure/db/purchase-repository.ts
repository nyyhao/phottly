import { and, eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { Purchase, PurchaseRepository } from '../../application/ports';
import { alreadyRecorded } from '../../domain/errors';
import type { Provider } from '../../domain/vocabulary';
import { purchases } from './schema';
export function createPurchaseRepository(db: Database): PurchaseRepository {
  return {
    async insert(tx: Transaction, purchase: Purchase) {
      try {
        await toDbTransaction(tx).insert(purchases).values(toRow(purchase));
      } catch (error) {
        if (isUniqueViolation(error, 'purchases_provider_payment_id_key')) throw alreadyRecorded('purchase');
        throw error;
      }
    },
    async getByProviderPaymentId(provider: Provider, providerPaymentId: string, tx?: Transaction) {
      const [row] = await executorFor(db, tx)
        .select()
        .from(purchases)
        .where(and(eq(purchases.provider, provider), eq(purchases.providerPaymentId, providerPaymentId)));
      return row ? toPurchase(row) : null;
    },
    async updateStatus(tx: Transaction, id: string, status: Purchase['status']) {
      await toDbTransaction(tx).update(purchases).set({ status }).where(eq(purchases.id, id));
    },
  };
}
type PurchaseRow = typeof purchases.$inferSelect;
function toPurchase(row: PurchaseRow): Purchase {
  return {
    id: row.id,
    userId: row.userId as UserId,
    provider: row.provider,
    providerPaymentId: row.providerPaymentId,
    packId: row.packId,
    credits: row.credits,
    amountMinor: row.amountMinor,
    currency: row.currency,
    taxIncluded: row.taxIncluded,
    status: row.status,
    purchasedAt: row.purchasedAt,
    grantEntryId: row.grantEntryId as LedgerEntryId,
  };
}
function toRow(purchase: Purchase): typeof purchases.$inferInsert {
  return {
    id: purchase.id,
    userId: purchase.userId,
    provider: purchase.provider,
    providerPaymentId: purchase.providerPaymentId,
    packId: purchase.packId,
    credits: purchase.credits,
    amountMinor: purchase.amountMinor,
    currency: purchase.currency,
    taxIncluded: purchase.taxIncluded,
    status: purchase.status,
    purchasedAt: purchase.purchasedAt,
    grantEntryId: purchase.grantEntryId,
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
