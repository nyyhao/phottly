import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeSuspendUser } from './suspend-user';
import { fakeIdentityBans, inMemoryEvents, inMemorySuspensions } from './testing/fakes';
const userId = 'user-1' as UserId;
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
function build() {
  const deps = {
    uow: immediateUnitOfWork(),
    suspensions: inMemorySuspensions(),
    events: inMemoryEvents(),
    identity: fakeIdentityBans(),
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
  };
  return { suspendUser: makeSuspendUser(deps), deps };
}
describe('suspendUser', () => {
  it('refuses a non-admin actor', async () => {
    const { suspendUser } = build();
    await expect(suspendUser({ actor: member, userId, kind: 'temporary', reason: 'x' })).rejects.toMatchObject({
      code: 'moderation.admin_only',
    });
  });
  it('opens a temporary suspension with a computed end date and bans at identity', async () => {
    const { suspendUser, deps } = build();
    const suspension = await suspendUser({
      actor: admin,
      userId,
      kind: 'temporary',
      reason: 'Blocked prompt',
      days: 10,
    });
    expect(suspension.endsAt?.toISOString()).toBe('2026-01-11T00:00:00.000Z');
    expect(deps.identity.banned).toEqual([userId]);
    expect(deps.events.all()).toMatchObject([{ source: 'admin', action: 'suspended', category: 'admin_action' }]);
  });
  it('opens a permanent suspension with no end date', async () => {
    const { suspendUser, deps } = build();
    const suspension = await suspendUser({
      actor: admin,
      userId,
      kind: 'permanent',
      reason: 'Zero tolerance violation',
    });
    expect(suspension.endsAt).toBeNull();
    expect(deps.identity.banned).toEqual([userId]);
  });
  it('suspending twice keeps both rows in the history', async () => {
    const { suspendUser, deps } = build();
    await suspendUser({ actor: admin, userId, kind: 'temporary', reason: 'first', days: 1 });
    await suspendUser({ actor: admin, userId, kind: 'temporary', reason: 'second', days: 2 });
    expect(await deps.suspensions.historyForUser(userId)).toHaveLength(2);
  });
});
