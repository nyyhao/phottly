import { sql } from 'drizzle-orm';
import { boolean, check, index, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { createdAt, optionalTimestamp, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import { ROLES } from '../../domain/vocabulary';
export const identitySchema = pgSchema('identity');
export const role = identitySchema.enum('role', ROLES);
export const userRoles = identitySchema.table('user_roles', {
  userId: ownerUserId().primaryKey(),
  role: role('role').notNull(),
  grantedBy: uuid('granted_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export const signupPolicy = identitySchema.table(
  'signup_policy',
  {
    id: boolean('id').primaryKey().default(true),
    emailSignupEnabled: boolean('email_signup_enabled').notNull().default(false),
    updatedAt: updatedAt(),
  },
  (table) => [check('signup_policy_singleton', sql`${table.id}`)],
);
export const disposableEmailDomains = identitySchema.table('disposable_email_domains', {
  domainHash: text('domain_hash').primaryKey(),
});
export const oauthClients = identitySchema.table('oauth_clients', {
  clientId: uuid('client_id').primaryKey().defaultRandom(),
  clientName: text('client_name').notNull(),
  redirectUris: text('redirect_uris').array().notNull(),
  createdAt: createdAt(),
});
export const oauthAuthorizationCodes = identitySchema.table(
  'oauth_authorization_codes',
  {
    code: text('code').primaryKey(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: 'cascade' }),
    userId: ownerUserId(),
    redirectUri: text('redirect_uri').notNull(),
    codeChallenge: text('code_challenge').notNull(),
    scope: text('scope').notNull().default('phottly'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    usedAt: optionalTimestamp('used_at'),
    createdAt: createdAt(),
  },
  (table) => [index('oauth_authorization_codes_expires_idx').on(table.expiresAt)],
);
export const oauthGrants = identitySchema.table(
  'oauth_grants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: ownerUserId(),
    clientId: uuid('client_id').references(() => oauthClients.clientId, { onDelete: 'set null' }),
    refreshTokenHash: text('refresh_token_hash').notNull().unique(),
    scope: text('scope').notNull().default('phottly'),
    createdAt: createdAt(),
    lastUsedAt: optionalTimestamp('last_used_at'),
    revokedAt: optionalTimestamp('revoked_at'),
    revokedReason: text('revoked_reason'),
  },
  (table) => [index('oauth_grants_user_idx').on(table.userId)],
);
