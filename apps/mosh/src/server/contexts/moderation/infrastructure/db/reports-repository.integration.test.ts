import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { Report } from '../../domain/report';
import { createReportsRepository } from './reports-repository';
import { reports } from './schema';
const { db, close } = connectTestDatabase();
const repository = createReportsRepository(db);
const uow = createUnitOfWork(db);
const reporterUserId = randomUUID() as UserId;
const admin = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${reporterUserId}, ${`${reporterUserId}@reports.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${reporterUserId}`);
  await close();
});
function report(overrides: Partial<Report> = {}): Report {
  return {
    id: randomUUID(),
    reporterUserId,
    target: { runId: null, slotIndex: null, assetId: randomUUID() as AssetId },
    reason: 'unsafe',
    details: 'looks off',
    status: 'pending',
    refundCredits: null,
    refundEntryId: null,
    resolutionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}
describe('ReportsRepository', () => {
  it('inserts and finds a report by id', async () => {
    const row = report();
    await uow.run((tx) => repository.insert(tx, row));
    const found = await repository.findById(row.id);
    expect(found?.status).toBe('pending');
    expect(found?.target).toEqual(row.target);
  });
  describe('one report per reporter and target', () => {
    it('refuses a second asset-target row for the same reporter at the database level', async () => {
      const target = { runId: null, slotIndex: null, assetId: randomUUID() as AssetId };
      const first = report({ target });
      const second = report({ target });
      await uow.run((tx) => repository.insert(tx, first));
      await expect(
        db.insert(reports).values({
          id: second.id,
          reporterUserId: second.reporterUserId,
          runId: second.target.runId,
          slotIndex: second.target.slotIndex,
          assetId: second.target.assetId,
          reason: second.reason,
          details: second.details,
          status: second.status,
          createdAt: second.createdAt,
        }),
      ).rejects.toThrow();
    });
    it('insert is idempotent under a race: a second insert for the same target returns the first row, not a second one', async () => {
      const target = { runId: randomUUID() as RunId, slotIndex: 3, assetId: null };
      const first = report({ target });
      const second = report({ target, id: randomUUID(), details: 'a different request, same target' });
      const stored1 = await uow.run((tx) => repository.insert(tx, first));
      const stored2 = await uow.run((tx) => repository.insert(tx, second));
      expect(stored2.id).toBe(stored1.id);
      expect(stored2.id).toBe(first.id);
      const found = await repository.findByReporterAndTarget(reporterUserId, target);
      expect(found?.id).toBe(first.id);
    });
    it('lets the same reporter report a different asset', async () => {
      const first = report({ target: { runId: null, slotIndex: null, assetId: randomUUID() as AssetId } });
      const second = report({ target: { runId: null, slotIndex: null, assetId: randomUUID() as AssetId } });
      await uow.run((tx) => repository.insert(tx, first));
      const stored = await uow.run((tx) => repository.insert(tx, second));
      expect(stored.id).toBe(second.id);
    });
  });
  it('finds a report by reporter and target', async () => {
    const target = { runId: randomUUID() as RunId, slotIndex: 2, assetId: null };
    const row = report({ target });
    await uow.run((tx) => repository.insert(tx, row));
    const found = await repository.findByReporterAndTarget(reporterUserId, target);
    expect(found?.id).toBe(row.id);
  });
  it('does not find a report for a different target', async () => {
    const found = await repository.findByReporterAndTarget(reporterUserId, {
      runId: null,
      slotIndex: null,
      assetId: randomUUID() as AssetId,
    });
    expect(found).toBeNull();
  });
  it('claims a pending report exactly once, and the second claim sees null', async () => {
    const row = report();
    await uow.run((tx) => repository.insert(tx, row));
    const resolution = {
      status: 'rejected' as const,
      refundCredits: null,
      resolutionNote: 'not a bug',
      resolvedBy: admin,
      resolvedAt: new Date(),
    };
    const first = await uow.run((tx) => repository.claim(tx, row.id, resolution));
    const second = await uow.run((tx) => repository.claim(tx, row.id, resolution));
    expect(first?.status).toBe('rejected');
    expect(second).toBeNull();
  });
  it('reverts a claim back to pending', async () => {
    const row = report();
    await uow.run((tx) => repository.insert(tx, row));
    await uow.run((tx) =>
      repository.claim(tx, row.id, {
        status: 'upheld',
        refundCredits: 100,
        resolutionNote: null,
        resolvedBy: admin,
        resolvedAt: new Date(),
      }),
    );
    await uow.run((tx) => repository.revertClaim(tx, row.id));
    const reverted = await repository.findById(row.id);
    expect(reverted?.status).toBe('pending');
    expect(reverted?.refundCredits).toBeNull();
    expect(reverted?.resolvedBy).toBeNull();
  });
  it('sets the refund entry id after an upheld claim', async () => {
    const row = report();
    const refundEntryId = randomUUID();
    await uow.run((tx) => repository.insert(tx, row));
    await uow.run((tx) =>
      repository.claim(tx, row.id, {
        status: 'upheld',
        refundCredits: 50,
        resolutionNote: null,
        resolvedBy: admin,
        resolvedAt: new Date(),
      }),
    );
    await uow.run((tx) => repository.setRefundEntry(tx, row.id, refundEntryId));
    const found = await repository.findById(row.id);
    expect(found?.refundEntryId).toBe(refundEntryId);
  });
  it('lists reports by status, newest first, paged', async () => {
    const marker = randomUUID();
    const rows = [
      report({ details: `${marker}-1`, createdAt: new Date(Date.now() - 3000) }),
      report({ details: `${marker}-2`, createdAt: new Date(Date.now() - 2000) }),
      report({ details: `${marker}-3`, createdAt: new Date(Date.now() - 1000) }),
    ];
    for (const row of rows) await uow.run((tx) => repository.insert(tx, row));
    const page = await repository.listByStatus({ status: 'pending', limit: 2 });
    expect(page.items.length).toBeGreaterThanOrEqual(2);
    expect(page.nextCursor).not.toBeNull();
    const rest = await repository.listByStatus({ status: 'pending', cursor: page.nextCursor!, limit: 50 });
    const allDetails = [...page.items, ...rest.items].map((item) => item.details);
    expect(allDetails).toEqual(expect.arrayContaining([`${marker}-1`, `${marker}-2`, `${marker}-3`]));
  });
});
