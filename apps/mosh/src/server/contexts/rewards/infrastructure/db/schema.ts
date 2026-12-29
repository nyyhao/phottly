import { sql } from 'drizzle-orm';
import { check, date, integer, pgSchema, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import { FEEDBACK_GIFT_SOURCES } from '../../domain/vocabulary';
export const rewardsSchema = pgSchema('rewards');
export const feedbackGiftSource = rewardsSchema.enum('feedback_source', FEEDBACK_GIFT_SOURCES);
export const streaks = rewardsSchema.table('streaks', {
  userId: ownerUserId().primaryKey(),
  currentStreak: integer('current_streak').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  lastClaimedOn: date('last_claimed_on', { mode: 'string' }),
  updatedAt: updatedAt(),
});
export const streakClaims = rewardsSchema.table(
  'streak_claims',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    claimedOn: date('claimed_on', { mode: 'string' }).notNull(),
    streakDay: integer('streak_day').notNull(),
    credits: integer('credits').notNull(),
    ledgerEntryId: uuid('ledger_entry_id').notNull(),
    claimedAt: timestamp('claimed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('streak_claims_user_claimed_on_key').on(table.userId, table.claimedOn)],
);
export const feedbackGifts = rewardsSchema.table(
  'feedback_gifts',
  {
    userId: ownerUserId().primaryKey(),
    rating: smallint('rating').notNull(),
    message: text('message').notNull(),
    improvement: text('improvement'),
    credits: integer('credits').notNull(),
    planTier: text('plan_tier'),
    source: feedbackGiftSource('source').notNull(),
    successfulRunsAtClaim: integer('successful_runs_at_claim'),
    ledgerEntryId: uuid('ledger_entry_id'),
    claimedAt: timestamp('claimed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [check('feedback_gifts_rating_range', sql`${table.rating} between 1 and 5`)],
);
