import { sql, type SQL } from 'drizzle-orm';
import { integer, pgSchema, primaryKey, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
export const authSchema = pgSchema('auth').existing();
export const authUsers = authSchema.table('users', {
  id: uuid('id').primaryKey(),
});
export const kernelSchema = pgSchema('kernel');
export const rateLimitWindows = kernelSchema.table(
  'rate_limit_windows',
  {
    bucket: text('bucket').notNull(),
    key: text('key').notNull(),
    windowStart: timestamp('window_start', { withTimezone: true, mode: 'date' }).notNull(),
    count: integer('count').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.bucket, table.key, table.windowStart] })],
);
export const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
export const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
export const optionalTimestamp = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
export const ownerUserId = (name = 'user_id') =>
  uuid(name)
    .notNull()
    .references(() => authUsers.id, { onDelete: 'cascade' });
export function isOneOf(column: AnyPgColumn, values: readonly string[]): SQL {
  const literals = values.map((value) => `'${value.replace(/'/g, "''")}'`).join(', ');
  return sql`${column} in (${sql.raw(literals)})`;
}
