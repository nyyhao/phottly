import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { hashDisposableDomain } from '../../application/disposable-domain-hash';
import { createDisposableDomainsRepository } from './disposable-domains-repository';
const { db, close } = connectTestDatabase();
const repository = createDisposableDomainsRepository(db);
const blockedDomain = `disposable-domains-test-${randomUUID()}.example`;
const blockedHash = hashDisposableDomain(blockedDomain);
beforeAll(async () => {
  await db.execute(sql`insert into identity.disposable_email_domains (domain_hash) values (${blockedHash})`);
});
afterAll(async () => {
  await db.execute(sql`delete from identity.disposable_email_domains where domain_hash = ${blockedHash}`);
  await close();
});
describe('createDisposableDomainsRepository', () => {
  it('reports a seeded hash as blocked', async () => {
    expect(await repository.isBlocked(blockedHash)).toBe(true);
  });
  it('reports an unseeded hash as not blocked', async () => {
    expect(await repository.isBlocked(hashDisposableDomain(`not-blocked-${randomUUID()}.example`))).toBe(false);
  });
});
