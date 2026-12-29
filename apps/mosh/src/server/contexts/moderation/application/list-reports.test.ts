import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { makeListReports } from './list-reports';
import { inMemoryReports } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('listReports', () => {
  it('refuses a non-admin actor', async () => {
    const listReports = makeListReports({ reports: inMemoryReports() });
    await expect(listReports(member, { limit: 10 })).rejects.toMatchObject({ code: 'moderation.admin_only' });
  });
  it('lists reports for an admin, filtered by status', async () => {
    const reports = inMemoryReports();
    await reports.insert({} as never, {
      id: 'r1',
      reporterUserId: 'user-1' as UserId,
      target: { runId: null, slotIndex: null, assetId: 'asset-1' as AssetId },
      reason: 'unsafe',
      details: 'x',
      status: 'pending',
      refundCredits: null,
      refundEntryId: null,
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    const listReports = makeListReports({ reports });
    const page = await listReports(admin, { status: 'pending', limit: 10 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe('r1');
  });
});
