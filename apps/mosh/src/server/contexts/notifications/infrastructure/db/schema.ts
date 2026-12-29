import { boolean, pgSchema, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import { PLATFORMS } from '../../domain/vocabulary';
export const notificationsSchema = pgSchema('notifications');
export const platform = notificationsSchema.enum('platform', PLATFORMS);
export const pushTokens = notificationsSchema.table(
  'push_tokens',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    token: text('token').notNull(),
    platform: platform('platform').notNull(),
    deviceName: text('device_name'),
    createdAt: createdAt(),
    lastRegisteredAt: timestamp('last_registered_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [unique('push_tokens_user_token_key').on(table.userId, table.token)],
);
export const pushPreferences = notificationsSchema.table('push_preferences', {
  userId: ownerUserId().primaryKey(),
  runFinished: boolean('run_finished').notNull().default(true),
  updatedAt: updatedAt(),
});
