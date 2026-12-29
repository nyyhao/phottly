import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createSuspension } from '../domain/suspension';
import { makeGetModerationStatus } from './get-moderation-status';
import { inMemorySuspensions } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
const subject = 'user-9' as UserId;
function build(now = new Date('2026-06-01T00:00:00Z')) {
  const suspensions = inMemorySuspensions();
  const getModerationStatus = makeGetModerationStatus({ suspensions, clock: { now: () => now } });
  return { suspensions, getModerationStatus };
}
describe('getModerationStatus', () => {
  it('is admin-only', async () => {
    const { getModerationStatus } = build();
    await expect(getModerationStatus(member, subject)).rejects.toMatchObject({ code: 'moderation.admin_only' });
  });
  it('reports the active suspension', async () => {
    const { suspensions, getModerationStatus } = build();
    const active = createSuspension({
      id: 's-1',
      userId: subject,
      kind: 'temporary',
      reason: 'spam',
      promptExcerpt: null,
      startsAt: new Date('2026-05-30T00:00:00Z'),
      endsAt: new Date('2026-06-30T00:00:00Z'),
      createdBy: admin.userId,
    });
    await suspensions.insert({} as never, active);
    const status = await getModerationStatus(admin, subject);
    expect(status.suspension?.id).toBe('s-1');
  });
  it('ignores lifted and lapsed suspensions', async () => {
    const { suspensions, getModerationStatus } = build(new Date('2026-07-15T00:00:00Z'));
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's-2',
        userId: subject,
        kind: 'temporary',
        reason: 'spam',
        promptExcerpt: null,
        startsAt: new Date('2026-05-30T00:00:00Z'),
        endsAt: new Date('2026-06-30T00:00:00Z'),
        createdBy: admin.userId,
      }),
    );
    const status = await getModerationStatus(admin, subject);
    expect(status.suspension).toBeNull();
  });
});
