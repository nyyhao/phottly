import { describe, expect, it, vi } from 'vitest';
import type { OpsEvent } from '@/server/contexts/moderation';
import type { UserId } from '@/server/kernel/domain/brand';
import {
  makeModerationCreditsRefundsPort,
  makeModerationIdentityBansPort,
  makeModerationOpsNotifierPort,
} from './moderation';
const userId = 'user-1' as UserId;
describe('makeModerationIdentityBansPort', () => {
  it('passes banAuthUser and unbanAuthUser straight through', () => {
    const banAuthUser = vi.fn();
    const unbanAuthUser = vi.fn();
    const port = makeModerationIdentityBansPort({ banAuthUser, unbanAuthUser });
    expect(port.banAuthUser).toBe(banAuthUser);
    expect(port.unbanAuthUser).toBe(unbanAuthUser);
  });
});
describe('makeModerationCreditsRefundsPort', () => {
  it('refunds with reason report_refund and reference type report', async () => {
    const refund = vi.fn().mockResolvedValue({ entryId: 'entry-1', balance: 10 });
    const port = makeModerationCreditsRefundsPort({ refund });
    const entryId = await port.refundReport({
      userId,
      reportId: 'report-1',
      credits: 50,
      idempotencyKey: 'report:report-1:refund',
    });
    expect(entryId).toBe('entry-1');
    expect(refund).toHaveBeenCalledWith({
      userId,
      amount: 50,
      reason: 'report_refund',
      reference: { type: 'report', id: 'report-1' },
      idempotencyKey: 'report:report-1:refund',
    });
  });
});
describe('makeModerationOpsNotifierPort', () => {
  it('passes every moderation OpsEvent variant through to notifications unchanged', async () => {
    const notifyOps = vi.fn().mockResolvedValue(undefined);
    const port = makeModerationOpsNotifierPort({ notifyOps });
    const event: OpsEvent = {
      type: 'moderation_block',
      userId,
      source: 'prompt',
      category: 'high-risk-term',
      severity: 'medium',
      reason: 'blocked',
    };
    await port.notifyOps(event);
    expect(notifyOps).toHaveBeenCalledWith(event);
  });
});
