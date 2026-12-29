import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import type { Report } from '../domain/report';
import { makeResolveReport } from './resolve-report';
import { fakeCreditsRefunds, inMemoryReports } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
const reporterUserId = 'user-1' as UserId;
const assetId = 'asset-1' as AssetId;
function pendingReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'report-1',
    reporterUserId,
    target: { runId: null, slotIndex: null, assetId },
    reason: 'unsafe',
    details: 'x',
    status: 'pending',
    refundCredits: null,
    refundEntryId: null,
    resolutionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}
function build(
  overrides: {
    credits?: ReturnType<typeof fakeCreditsRefunds>;
  } = {},
) {
  const reports = inMemoryReports();
  const credits = overrides.credits ?? fakeCreditsRefunds();
  const deps = { uow: immediateUnitOfWork(), reports, credits, clock: fixedClock('2026-02-01T00:00:00Z') };
  return { resolveReport: makeResolveReport(deps), reports, credits };
}
describe('resolveReport', () => {
  it('refuses a non-admin actor', async () => {
    const { resolveReport } = build();
    await expect(
      resolveReport({ actor: member, reportId: 'report-1', outcome: 'rejected' }),
    ).rejects.toMatchObject({
      code: 'moderation.admin_only',
    });
  });
  it('rejects a report with no refund', async () => {
    const { resolveReport, reports } = build();
    await reports.insert({} as never, pendingReport());
    const result = await resolveReport({
      actor: admin,
      reportId: 'report-1',
      outcome: 'rejected',
      resolutionNote: 'not a bug',
    });
    expect(result.status).toBe('rejected');
    expect(result.refundCredits).toBeNull();
  });
  it('upholds a report and refunds credits through the port', async () => {
    const { credits } = build();
    const reports = inMemoryReports();
    await reports.insert({} as never, pendingReport());
    const deps = { uow: immediateUnitOfWork(), reports, credits, clock: fixedClock('2026-02-01T00:00:00Z') };
    const resolve = makeResolveReport(deps);
    const result = await resolve({ actor: admin, reportId: 'report-1', outcome: 'upheld', refundCredits: 150 });
    expect(result.status).toBe('upheld');
    expect(result.refundCredits).toBe(150);
    expect(result.refundEntryId).toBe('entry-1');
    expect(credits.refunds).toEqual([
      { userId: reporterUserId, reportId: 'report-1', credits: 150, idempotencyKey: 'report:report-1:refund' },
    ]);
  });
  it('requires a positive refund amount to uphold', async () => {
    const reports = inMemoryReports();
    await reports.insert({} as never, pendingReport());
    const deps = {
      uow: immediateUnitOfWork(),
      reports,
      credits: fakeCreditsRefunds(),
      clock: fixedClock('2026-02-01T00:00:00Z'),
    };
    const resolve = makeResolveReport(deps);
    await expect(resolve({ actor: admin, reportId: 'report-1', outcome: 'upheld' })).rejects.toMatchObject({
      code: 'moderation.invalid_refund_amount',
    });
    await expect(
      resolve({ actor: admin, reportId: 'report-1', outcome: 'upheld', refundCredits: 0 }),
    ).rejects.toMatchObject({
      code: 'moderation.invalid_refund_amount',
    });
  });
  it('reverts the claim when the refund fails, leaving the report pending', async () => {
    const reports = inMemoryReports();
    await reports.insert({} as never, pendingReport());
    const failingCredits = fakeCreditsRefunds({ fail: true });
    const deps = {
      uow: immediateUnitOfWork(),
      reports,
      credits: failingCredits,
      clock: fixedClock('2026-02-01T00:00:00Z'),
    };
    const resolve = makeResolveReport(deps);
    await expect(
      resolve({ actor: admin, reportId: 'report-1', outcome: 'upheld', refundCredits: 100 }),
    ).rejects.toThrow('refund failed');
    const stored = await reports.findById('report-1');
    expect(stored?.status).toBe('pending');
    expect(stored?.refundCredits).toBeNull();
  });
  it('is idempotent: resolving an already-resolved report is refused', async () => {
    const reports = inMemoryReports();
    await reports.insert({} as never, pendingReport({ status: 'rejected', resolvedAt: new Date() }));
    const deps = {
      uow: immediateUnitOfWork(),
      reports,
      credits: fakeCreditsRefunds(),
      clock: fixedClock('2026-02-01T00:00:00Z'),
    };
    const resolve = makeResolveReport(deps);
    await expect(
      resolve({ actor: admin, reportId: 'report-1', outcome: 'upheld', refundCredits: 100 }),
    ).rejects.toMatchObject({
      code: 'moderation.report_already_resolved',
    });
  });
  it('throws report_not_found for an unknown id', async () => {
    const { resolveReport } = build();
    await expect(resolveReport({ actor: admin, reportId: 'missing', outcome: 'rejected' })).rejects.toMatchObject({
      code: 'moderation.report_not_found',
    });
  });
});
