import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { sql } from 'drizzle-orm';
import { createBlockedIdentity, type BlockedIdentity } from '../../domain/blocked-identity';
import { createBlockedIdentitiesRepository } from './blocked-identities-repository';
import { blockedIdentities } from './schema';
const { db, close } = connectTestDatabase();
const repository = createBlockedIdentitiesRepository(db);
const uow = createUnitOfWork(db);
const raised: string[] = [];
afterAll(async () => {
  if (raised.length > 0) {
    await db.execute(
      sql`delete from moderation.blocked_identities where id in (${sql.join(
        raised.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
  }
  await close();
});
function block(overrides: Partial<Parameters<typeof createBlockedIdentity>[0]> = {}): BlockedIdentity {
  const id = randomUUID();
  raised.push(id);
  return createBlockedIdentity({
    id,
    kind: 'email',
    identityHmac: randomUUID(),
    reason: 'Account terminated for policy violation.',
    severity: 'high',
    permanent: false,
    expiresAt: new Date(Date.now() + 86400000),
    originUserId: null,
    evidenceId: null,
    createdAt: new Date(),
    ...overrides,
  });
}
describe('BlockedIdentitiesRepository', () => {
  it('upserts and finds an active block by hash', async () => {
    const entry = block();
    await uow.run((tx) => repository.upsert(tx, entry));
    const found = await repository.findActive([{ kind: 'email', hmac: entry.identityHmac }], new Date());
    expect(found?.id).toBe(entry.id);
  });
  it('does not find a block for an unrelated hash', async () => {
    expect(await repository.findActive([{ kind: 'email', hmac: randomUUID() }], new Date())).toBeNull();
  });
  it('does not find an expired, non-permanent block', async () => {
    const entry = block({ expiresAt: new Date(Date.now() - 1000) });
    await uow.run((tx) => repository.upsert(tx, entry));
    expect(await repository.findActive([{ kind: 'email', hmac: entry.identityHmac }], new Date())).toBeNull();
  });
  it('finds a permanent block with no expiry', async () => {
    const entry = block({ permanent: true, expiresAt: null });
    await uow.run((tx) => repository.upsert(tx, entry));
    const found = await repository.findActive([{ kind: 'email', hmac: entry.identityHmac }], new Date());
    expect(found?.permanent).toBe(true);
  });
  it('prefers an email match when both an email and fingerprint hash are given', async () => {
    const email = block({ kind: 'email' });
    const fingerprint = block({ kind: 'fingerprint' });
    await uow.run((tx) => repository.upsert(tx, email));
    await uow.run((tx) => repository.upsert(tx, fingerprint));
    const found = await repository.findActive(
      [
        { kind: 'fingerprint', hmac: fingerprint.identityHmac },
        { kind: 'email', hmac: email.identityHmac },
      ],
      new Date(),
    );
    expect(found?.id).toBe(email.id);
  });
  it('upserting the same (kind, hash) again refreshes the row instead of duplicating it', async () => {
    const entry = block();
    await uow.run((tx) => repository.upsert(tx, entry));
    await uow.run((tx) => repository.upsert(tx, { ...entry, reason: 'updated reason' }));
    const found = await repository.findActive([{ kind: 'email', hmac: entry.identityHmac }], new Date());
    expect(found?.reason).toBe('updated reason');
  });
  it('liftExpired lifts a non-permanent block past its expiry and never touches a permanent one', async () => {
    const expired = block({ expiresAt: new Date(Date.now() - 1000) });
    const permanent = block({ permanent: true, expiresAt: null });
    await uow.run((tx) => repository.upsert(tx, expired));
    await uow.run((tx) => repository.upsert(tx, permanent));
    const lifted = await uow.run((tx) => repository.liftExpired(tx, new Date()));
    expect(lifted).toBeGreaterThanOrEqual(1);
    const [expiredRow] = await db
      .select()
      .from(blockedIdentities)
      .where(sql`id = ${expired.id}`);
    const [permanentRow] = await db
      .select()
      .from(blockedIdentities)
      .where(sql`id = ${permanent.id}`);
    expect(expiredRow?.liftedAt).not.toBeNull();
    expect(permanentRow?.liftedAt).toBeNull();
  });
});
