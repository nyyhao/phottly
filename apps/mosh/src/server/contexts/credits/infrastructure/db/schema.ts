import { sql } from 'drizzle-orm';
import { check, index, integer, pgSchema, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import { LEDGER_REASONS, LEDGER_REFERENCE_TYPES } from '../../domain/vocabulary';
export const creditsSchema = pgSchema('credits');
export const ledgerReason = creditsSchema.enum('reason', LEDGER_REASONS);
export const ledgerReferenceType = creditsSchema.enum('reference_type', LEDGER_REFERENCE_TYPES);
export const balances = creditsSchema.table(
  'balances',
  {
    userId: ownerUserId().primaryKey(),
    balance: integer('balance').notNull().default(0),
    updatedAt: updatedAt(),
  },
  (table) => [check('balances_non_negative', sql`${table.balance} >= 0`)],
);
export const ledgerEntries = creditsSchema.table(
  'ledger_entries',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    delta: integer('delta').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    reason: ledgerReason('reason').notNull(),
    referenceType: ledgerReferenceType('reference_type'),
    referenceId: text('reference_id'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    note: text('note'),
    actorUserId: uuid('actor_user_id'),
    createdAt: createdAt(),
  },
  (table) => [
    check('ledger_entries_delta_non_zero', sql`${table.delta} <> 0`),
    check(
      'ledger_entries_reference_complete',
      sql`(${table.referenceType} is null) = (${table.referenceId} is null)`,
    ),
    index('ledger_entries_user_created_idx').on(table.userId, table.createdAt.desc()),
    index('ledger_entries_reference_idx').on(table.referenceType, table.referenceId),
  ],
);
