import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createDatabase } from '@/server/kernel/infrastructure/db/client';
import { systemClock } from '@/server/kernel/infrastructure/system';
import { createGoTrueAuthProvider } from './gotrue-auth-provider';
import { TEST_DATABASE_URL } from '@/server/kernel/testing/integration/database';
const RUN = process.env.RUN_GOTRUE_INTEGRATION_TESTS === '1';
const GOTRUE_URL = process.env.TEST_GOTRUE_URL ?? '';
const JWT_SECRET = process.env.TEST_GOTRUE_JWT_SECRET ?? '';
if (RUN) {
  const url = new URL(GOTRUE_URL);
  if (
    url.origin !== GOTRUE_URL ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.protocol !== 'http:' ||
    process.env.GOTRUE_URL === GOTRUE_URL ||
    JWT_SECRET.length < 32 ||
    JWT_SECRET === process.env.SUPABASE_JWT_SECRET
  )
    throw new Error('Use an isolated local GoTrue test instance.');
}
describe.skipIf(!RUN)('createGoTrueAuthProvider (real GoTrue)', () => {
  const { db, pool } = createDatabase({
    url: TEST_DATABASE_URL,
    poolMax: 2,
    applicationName: 'phottly-gotrue-integration-test',
  });
  const provider = createGoTrueAuthProvider({
    fetch,
    baseUrl: GOTRUE_URL,
    jwtSecret: JWT_SECRET,
    clock: systemClock,
  });
  const userId = randomUUID() as UserId;
  beforeAll(async () => {
    await db.execute(sql`
      insert into auth.users (
        id, instance_id, aud, role, email, raw_app_meta_data,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        created_at, updated_at
      ) values (
        ${userId}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        ${`${userId}@gotrue-adapter.example`}, '{"provider":"google"}',
        '', '', '', '',
        now(), now()
      )
    `);
  });
  afterAll(async () => {
    await db.execute(sql`delete from auth.users where id = ${userId}`);
    await pool.end();
  });
  it('refuses a wrong password with the real invalid_credentials response', async () => {
    await expect(
      provider.signInWithPassword(`${userId}@gotrue-adapter.example`, 'definitely-wrong'),
    ).rejects.toMatchObject({
      code: 'identity.invalid_credentials',
    });
  });
  it('refuses an email signup while the shared signup policy is closed', async () => {
    const [{ email_signup_enabled: enabled }] = (
      await db.execute<{
        email_signup_enabled: boolean;
      }>(sql`select email_signup_enabled from identity.signup_policy where id`)
    ).rows;
    if (enabled) return;
    await expect(
      provider.signUpWithPassword(`new-${randomUUID()}@gotrue-adapter.example`, 'correct-horse-battery-9'),
    ).rejects.toMatchObject({ code: 'identity.invalid_credentials' });
  });
  it('bans, unbans and deletes a real account through the admin API', async () => {
    await provider.banUser(userId, { permanent: false, until: new Date(Date.now() + 3600000) });
    const [{ banned_until: bannedAfterBan }] = (
      await db.execute<{
        banned_until: string | null;
      }>(sql`select banned_until from auth.users where id = ${userId}`)
    ).rows;
    expect(bannedAfterBan).not.toBeNull();
    await provider.unbanUser(userId);
    const [{ banned_until: bannedAfterUnban }] = (
      await db.execute<{
        banned_until: string | null;
      }>(sql`select banned_until from auth.users where id = ${userId}`)
    ).rows;
    expect(bannedAfterUnban).toBeNull();
    await provider.deleteUser(userId);
    const remaining = await db.execute<{ exists: number }>(
      sql`select 1 as exists from auth.users where id = ${userId}`,
    );
    expect(remaining.rows).toHaveLength(0);
  });
});
