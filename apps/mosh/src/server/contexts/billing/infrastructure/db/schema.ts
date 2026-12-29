import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  date,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  authUsers,
  createdAt,
  isOneOf,
  optionalTimestamp,
  ownerUserId,
  updatedAt,
} from '@/server/kernel/infrastructure/db/schema';
import { PLAN_TIERS } from '../../domain/models/plan-catalog';
import {
  ALLOWANCES,
  BILLING_CYCLES,
  DISPUTE_PRIORITIES,
  DISPUTE_STATUSES,
  DISPUTE_TYPES,
  ENVIRONMENTS,
  PROVIDERS,
  PURCHASE_STATUSES,
  REFUND_KINDS,
  STORES,
  SUBSCRIPTION_STATUSES,
  WEBHOOK_EVENT_STATUSES,
} from '../../domain/vocabulary';
export const billingSchema = pgSchema('billing');
export const provider = billingSchema.enum('provider', PROVIDERS);
export const store = billingSchema.enum('store', STORES);
export const billingCycle = billingSchema.enum('billing_cycle', BILLING_CYCLES);
export const subscriptionStatus = billingSchema.enum('subscription_status', SUBSCRIPTION_STATUSES);
export const environment = billingSchema.enum('environment', ENVIRONMENTS);
export const purchaseStatus = billingSchema.enum('purchase_status', PURCHASE_STATUSES);
export const refundKind = billingSchema.enum('refund_kind', REFUND_KINDS);
export const webhookEventStatus = billingSchema.enum('webhook_event_status', WEBHOOK_EVENT_STATUSES);
export const allowance = billingSchema.enum('allowance', ALLOWANCES);
export const disputeType = billingSchema.enum('dispute_type', DISPUTE_TYPES);
export const disputeStatus = billingSchema.enum('dispute_status', DISPUTE_STATUSES);
export const disputePriority = billingSchema.enum('dispute_priority', DISPUTE_PRIORITIES);
export const subscriptions = billingSchema.table(
  'subscriptions',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    provider: provider('provider').notNull(),
    providerSubscriptionId: text('provider_subscription_id'),
    providerCustomerId: text('provider_customer_id'),
    providerProductId: text('provider_product_id'),
    grantedBy: uuid('granted_by'),
    store: store('store'),
    planTier: text('plan_tier').notNull(),
    billingCycle: billingCycle('billing_cycle').notNull(),
    monthlyCredits: integer('monthly_credits').notNull(),
    status: subscriptionStatus('status').notNull(),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true, mode: 'date' }).notNull(),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true, mode: 'date' }).notNull(),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    canceledAt: optionalTimestamp('canceled_at'),
    environment: environment('environment').notNull(),
    originalTransactionId: text('original_transaction_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check('subscriptions_plan_tier_known', isOneOf(table.planTier, PLAN_TIERS)),
    check(
      'subscriptions_provider_subscription_id_required',
      sql`${table.providerSubscriptionId} is not null or ${table.provider} = 'manual'`,
    ),
    uniqueIndex('subscriptions_provider_subscription_id_key').on(table.provider, table.providerSubscriptionId),
    index('subscriptions_user_status_idx').on(table.userId, table.status),
  ],
);
export const purchases = billingSchema.table(
  'purchases',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    provider: provider('provider').notNull(),
    providerPaymentId: text('provider_payment_id').notNull(),
    packId: text('pack_id').notNull(),
    credits: integer('credits').notNull(),
    amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    taxIncluded: boolean('tax_included'),
    status: purchaseStatus('status').notNull(),
    purchasedAt: timestamp('purchased_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    grantEntryId: uuid('grant_entry_id').notNull(),
  },
  (table) => [
    uniqueIndex('purchases_provider_payment_id_key').on(table.provider, table.providerPaymentId),
    index('purchases_user_id_idx').on(table.userId),
  ],
);
export const refunds = billingSchema.table(
  'refunds',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    provider: provider('provider').notNull(),
    providerRefundId: text('provider_refund_id').notNull(),
    kind: refundKind('kind').notNull(),
    purchaseId: uuid('purchase_id').references(() => purchases.id),
    subscriptionId: uuid('subscription_id').references(() => subscriptions.id),
    amountMinor: bigint('amount_minor', { mode: 'bigint' }),
    currency: char('currency', { length: 3 }),
    creditsRequested: integer('credits_requested').notNull(),
    creditsClawedBack: integer('credits_clawed_back').notNull(),
    clawbackEntryId: uuid('clawback_entry_id'),
    reason: text('reason'),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('refunds_provider_refund_id_key').on(table.provider, table.providerRefundId),
    index('refunds_user_id_idx').on(table.userId),
    index('refunds_purchase_id_idx').on(table.purchaseId),
  ],
);
export const disputes = billingSchema.table(
  'disputes',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').references(() => authUsers.id, { onDelete: 'cascade' }),
    type: disputeType('type').notNull(),
    status: disputeStatus('status').notNull().default('open'),
    priority: disputePriority('priority').notNull().default('medium'),
    subject: text('subject').notNull(),
    description: text('description').notNull(),
    resolution: text('resolution'),
    adminNotes: text('admin_notes'),
    metadata: jsonb('metadata'),
    resolvedBy: uuid('resolved_by'),
    resolvedAt: optionalTimestamp('resolved_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('disputes_user_created_idx').on(table.userId, table.createdAt.desc()),
    index('disputes_status_idx').on(table.status),
    index('disputes_priority_idx').on(table.priority),
  ],
);
export const webhookEvents = billingSchema.table(
  'webhook_events',
  {
    provider: provider('provider').notNull(),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    livemode: boolean('livemode'),
    status: webhookEventStatus('status').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    processingStartedAt: optionalTimestamp('processing_started_at'),
    processedAt: optionalTimestamp('processed_at'),
    failedAt: optionalTimestamp('failed_at'),
    error: text('error'),
    payload: jsonb('payload'),
  },
  (table) => [primaryKey({ columns: [table.provider, table.eventId] })],
);
export const allowanceUsage = billingSchema.table(
  'allowance_usage',
  {
    userId: ownerUserId(),
    allowance: allowance('allowance').notNull(),
    periodStart: date('period_start', { mode: 'string' }).notNull(),
    used: integer('used').notNull().default(0),
    updatedAt: updatedAt(),
  },
  (table) => [
    check('allowance_usage_used_non_negative', sql`${table.used} >= 0`),
    primaryKey({ columns: [table.userId, table.allowance, table.periodStart] }),
  ],
);
