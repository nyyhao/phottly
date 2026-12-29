import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
const { db, close } = connectTestDatabase();
afterAll(() => close());
async function insertUser(email: string, provider: string) {
  const id = randomUUID();
  await db.execute(sql`
    insert into auth.users (id, email, raw_app_meta_data)
    values (${id}, ${email}, ${JSON.stringify({ provider })}::jsonb)
  `);
  return id;
}
async function expectDatabaseError(promise: Promise<unknown>, message: RegExp) {
  await expect(promise).rejects.toMatchObject({ cause: { message: expect.stringMatching(message) } });
}
async function setEmailSignup(enabled: boolean) {
  await db.execute(sql`update identity.signup_policy set email_signup_enabled = ${enabled} where id`);
}
beforeEach(async () => {
  await db.execute(
    sql`delete from auth.users where email like '%@guard-test.example' or email in ('first.person+promo@gmail.com','firstperson@gmail.com')`,
  );
  await db.execute(
    sql`delete from identity.disposable_email_domains where domain_hash=encode(sha256(convert_to('guard-test.example','UTF8')), 'hex')`,
  );
  await setEmailSignup(false);
});
describe('signup guard', () => {
  it('refuses email signups while the policy is closed, and allows OAuth', async () => {
    await expectDatabaseError(insertUser('someone@guard-test.example', 'email'), /signup_blocked_email_disabled/);
    await expect(insertUser('oauth@guard-test.example', 'google')).resolves.toBeTruthy();
  });
  it('refuses disposable domains for every provider', async () => {
    await db.execute(sql`
      insert into identity.disposable_email_domains (domain_hash)
      values (encode(sha256(convert_to('guard-test.example', 'UTF8')), 'hex'))
    `);
    await setEmailSignup(true);
    await expectDatabaseError(insertUser('a@guard-test.example', 'email'), /signup_blocked_disposable_email/);
    await expectDatabaseError(insertUser('b@guard-test.example', 'apple'), /signup_blocked_disposable_email/);
  });
  it('allows one email account per normalized inbox', async () => {
    await setEmailSignup(true);
    await insertUser('first.person+promo@gmail.com', 'email');
    await expectDatabaseError(insertUser('firstperson@gmail.com', 'email'), /signup_blocked_duplicate_inbox/);
  });
});
describe('age verification', () => {
  it('keeps a recorded birth date forever', async () => {
    const userId = await insertUser('age@guard-test.example', 'google');
    await db.execute(sql`
      insert into accounts.age_verifications (user_id, birth_date, method)
      values (${userId}, '2000-01-01', 'birth_date')
    `);
    await expectDatabaseError(
      db.execute(sql`update accounts.age_verifications set birth_date = '1990-01-01' where user_id = ${userId}`),
      /birth_date is write-once/,
    );
  });
});
