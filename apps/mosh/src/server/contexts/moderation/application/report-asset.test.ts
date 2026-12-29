import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeReportAsset } from './report-asset';
import { fakeOpsNotifier, inMemoryReports } from './testing/fakes';
const reporter: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const system: Actor = { kind: 'system', name: 'worker' };
const runId = 'run-1' as RunId;
const assetId = 'asset-1' as AssetId;
function build() {
  const deps = {
    uow: immediateUnitOfWork(),
    reports: inMemoryReports(),
    notifier: fakeOpsNotifier(),
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
  };
  return { reportAsset: makeReportAsset(deps), deps };
}
describe('reportAsset', () => {
  it('refuses a non-user actor', async () => {
    const { reportAsset } = build();
    await expect(
      reportAsset({ actor: system, runId, slotIndex: 0, assetId: null, reason: 'unsafe', details: 'x' }),
    ).rejects.toMatchObject({ code: 'moderation.actor_not_user' });
  });
  it('creates a pending report and notifies ops', async () => {
    const { reportAsset, deps } = build();
    const report = await reportAsset({
      actor: reporter,
      runId,
      slotIndex: 0,
      assetId: null,
      reason: 'unsafe',
      details: 'looks off',
    });
    expect(report.status).toBe('pending');
    expect(deps.reports.all()).toHaveLength(1);
    expect(deps.notifier.events).toMatchObject([{ type: 'moderation_report' }]);
  });
  it('returns the existing report for a second report of the same target, instead of creating another', async () => {
    const { reportAsset, deps } = build();
    const first = await reportAsset({
      actor: reporter,
      runId,
      slotIndex: 0,
      assetId: null,
      reason: 'unsafe',
      details: 'x',
    });
    const second = await reportAsset({
      actor: reporter,
      runId,
      slotIndex: 0,
      assetId: null,
      reason: 'other',
      details: 'y',
    });
    expect(second).toEqual(first);
    expect(deps.reports.all()).toHaveLength(1);
    expect(deps.notifier.events).toHaveLength(1);
  });
  it('allows the same reporter to report a different slot of the same run', async () => {
    const { reportAsset } = build();
    await reportAsset({ actor: reporter, runId, slotIndex: 0, assetId: null, reason: 'unsafe', details: 'x' });
    await expect(
      reportAsset({ actor: reporter, runId, slotIndex: 1, assetId: null, reason: 'unsafe', details: 'y' }),
    ).resolves.toMatchObject({ status: 'pending' });
  });
  it('accepts an asset-only target', async () => {
    const { reportAsset } = build();
    await expect(
      reportAsset({ actor: reporter, runId: null, slotIndex: null, assetId, reason: 'artifacts', details: 'x' }),
    ).resolves.toMatchObject({ status: 'pending' });
  });
  it('refuses a target with neither a run nor an asset', async () => {
    const { reportAsset } = build();
    await expect(
      reportAsset({ actor: reporter, runId: null, slotIndex: null, assetId: null, reason: 'other', details: 'x' }),
    ).rejects.toThrow(/asset or the run/);
  });
  it('returns the winner and skips the ops ping when insert reports someone else already won the race', async () => {
    const winner = {
      id: 'winner-report',
      reporterUserId: reporter.kind === 'user' ? reporter.userId : ('' as UserId),
      target: { runId, slotIndex: 0, assetId: null },
      reason: 'unsafe' as const,
      details: 'from the other request',
      status: 'pending' as const,
      refundCredits: null,
      refundEntryId: null,
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    const deps = {
      uow: immediateUnitOfWork(),
      reports: { ...inMemoryReports(), insert: async () => winner, findByReporterAndTarget: async () => null },
      notifier: fakeOpsNotifier(),
      clock: fixedClock('2026-01-01T00:00:00Z'),
      ids: sequentialIds(),
    };
    const reportAsset = makeReportAsset(deps);
    const result = await reportAsset({
      actor: reporter,
      runId,
      slotIndex: 0,
      assetId: null,
      reason: 'unsafe',
      details: 'x',
    });
    expect(result).toEqual(winner);
    expect(deps.notifier.events).toHaveLength(0);
  });
});
