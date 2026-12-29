import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createEvidence, type Evidence } from '../../domain/evidence';
import { createEvidenceRepository } from './evidence-repository';
import { evidence as evidenceTable } from './schema';
const { db, close } = connectTestDatabase();
const repository = createEvidenceRepository(db);
const uow = createUnitOfWork(db);
const raised: string[] = [];
afterAll(async () => {
  if (raised.length > 0) {
    await db.execute(
      sql`delete from moderation.evidence where id in (${sql.join(
        raised.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
  }
  await close();
});
function bundle(overrides: Partial<Parameters<typeof createEvidence>[0]> = {}): Evidence {
  const id = randomUUID();
  raised.push(id);
  const capturedAt = overrides.capturedAt ?? new Date();
  return createEvidence({
    id,
    subjectUserId: randomUUID() as UserId,
    emailHmac: randomUUID(),
    email: null,
    severity: 'high',
    reason: 'Enforcement history retained at deletion.',
    category: 'account_enforcement',
    promptExcerpt: null,
    matchedTerms: null,
    evidence: { tier: 'standard' },
    holdBasis: 'ban_evasion',
    holdExpiresAt: new Date(capturedAt.getTime() + 86400000),
    reviewDueAt: new Date(capturedAt.getTime() + 1000),
    capturedAt,
    capturedReason: 'account_deletion',
    ...overrides,
  });
}
describe('EvidenceRepository', () => {
  it('inserts an evidence bundle', async () => {
    const item = bundle();
    await expect(uow.run((tx) => repository.insert(tx, item))).resolves.toBeUndefined();
    const [row] = await db
      .select()
      .from(evidenceTable)
      .where(sql`id = ${item.id}`);
    expect(row?.holdBasis).toBe('ban_evasion');
    expect(row?.evidence).toEqual({ tier: 'standard' });
  });
  it('purges evidence past its hold expiry', async () => {
    const past = new Date(Date.now() - 10000);
    const item = bundle({ capturedAt: past, holdExpiresAt: new Date(past.getTime() + 1000), reviewDueAt: past });
    await uow.run((tx) => repository.insert(tx, item));
    const purged = await uow.run((tx) => repository.purgeExpired(tx, new Date(), 30));
    expect(purged).toBeGreaterThanOrEqual(1);
    const [row] = await db
      .select()
      .from(evidenceTable)
      .where(sql`id = ${item.id}`);
    expect(row).toBeUndefined();
  });
  it('keeps evidence whose hold has not expired', async () => {
    const item = bundle();
    await uow.run((tx) => repository.insert(tx, item));
    await uow.run((tx) => repository.purgeExpired(tx, new Date(), 30));
    const [row] = await db
      .select()
      .from(evidenceTable)
      .where(sql`id = ${item.id}`);
    expect(row).toBeDefined();
  });
});
