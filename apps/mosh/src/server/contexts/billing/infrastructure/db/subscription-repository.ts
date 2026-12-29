import { and, eq, gt, inArray, or } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { isPlanTier } from '../../domain/models/plan-catalog';
import type { Subscription } from '../../domain/models/subscription';
import type { NewSubscription, SubscriptionRepository } from '../../application/ports';
import type { Provider, SubscriptionStatus } from '../../domain/vocabulary';
import { subscriptions } from './schema';
export function createSubscriptionRepository(db: Database): SubscriptionRepository {
  return {
    async insert(
      tx: Transaction,
      subscription: NewSubscription & {
        readonly id: string;
      },
    ) {
      const [row] = await toDbTransaction(tx).insert(subscriptions).values(toRow(subscription)).returning();
      return toSubscription(row!);
    },
    async save(tx: Transaction, subscription: Subscription) {
      await toDbTransaction(tx)
        .update(subscriptions)
        .set(toRow(subscription))
        .where(eq(subscriptions.id, subscription.id));
    },
    async getById(id: string, tx?: Transaction) {
      const [row] = await executorFor(db, tx).select().from(subscriptions).where(eq(subscriptions.id, id));
      return row ? toSubscription(row) : null;
    },
    async getByProviderSubscriptionId(provider: Provider, providerSubscriptionId: string, tx?: Transaction) {
      const [row] = await executorFor(db, tx)
        .select()
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.provider, provider),
            eq(subscriptions.providerSubscriptionId, providerSubscriptionId),
          ),
        );
      return row ? toSubscription(row) : null;
    },
    async upsertByProviderSubscriptionId(
      tx: Transaction,
      subscription: NewSubscription & {
        readonly id: string;
      },
    ) {
      const row = toRow(subscription);
      const { id: _proposedId, ...updatable } = row;
      const [saved] = await toDbTransaction(tx)
        .insert(subscriptions)
        .values(row)
        .onConflictDoUpdate({
          target: [subscriptions.provider, subscriptions.providerSubscriptionId],
          set: updatable,
        })
        .returning();
      return toSubscription(saved!);
    },
    async listByUserId(userId: UserId, tx?: Transaction) {
      const rows = await executorFor(db, tx).select().from(subscriptions).where(eq(subscriptions.userId, userId));
      return rows.map(toSubscription);
    },
    async listActive(now: Date) {
      const rows = await db
        .select()
        .from(subscriptions)
        .where(
          and(
            or(eq(subscriptions.status, 'active'), eq(subscriptions.status, 'trialing')),
            gt(subscriptions.currentPeriodEnd, now),
          ),
        );
      return rows.map(toSubscription);
    },
    async hasEverHeldStatus(userId: UserId, statuses: readonly SubscriptionStatus[]) {
      const [row] = await db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, [...statuses])))
        .limit(1);
      return row !== undefined;
    },
    async listByProviderCustomerId(provider: Provider, providerCustomerId: string) {
      const rows = await db
        .select()
        .from(subscriptions)
        .where(
          and(eq(subscriptions.provider, provider), eq(subscriptions.providerCustomerId, providerCustomerId)),
        );
      return rows.map(toSubscription);
    },
  };
}
type SubscriptionRow = typeof subscriptions.$inferSelect;
function toSubscription(row: SubscriptionRow): Subscription {
  if (!isPlanTier(row.planTier)) {
    throw new Error(`Stored subscription ${row.id} has an unknown plan tier "${row.planTier}".`);
  }
  return {
    id: row.id,
    userId: row.userId as UserId,
    provider: row.provider,
    providerSubscriptionId: row.providerSubscriptionId,
    providerCustomerId: row.providerCustomerId,
    providerProductId: row.providerProductId,
    grantedBy: row.grantedBy as UserId | null,
    store: row.store,
    planTier: row.planTier,
    billingCycle: row.billingCycle,
    monthlyCredits: row.monthlyCredits,
    status: row.status,
    currentPeriodStart: row.currentPeriodStart,
    currentPeriodEnd: row.currentPeriodEnd,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    canceledAt: row.canceledAt,
    environment: row.environment,
    originalTransactionId: row.originalTransactionId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
function toRow(
  subscription: NewSubscription & {
    readonly id: string;
  },
): typeof subscriptions.$inferInsert {
  return {
    id: subscription.id,
    userId: subscription.userId,
    provider: subscription.provider,
    providerSubscriptionId: subscription.providerSubscriptionId,
    providerCustomerId: subscription.providerCustomerId,
    providerProductId: subscription.providerProductId,
    grantedBy: subscription.grantedBy,
    store: subscription.store,
    planTier: subscription.planTier,
    billingCycle: subscription.billingCycle,
    monthlyCredits: subscription.monthlyCredits,
    status: subscription.status,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    canceledAt: subscription.canceledAt,
    environment: subscription.environment,
    originalTransactionId: subscription.originalTransactionId,
  };
}
