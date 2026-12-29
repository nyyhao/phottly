import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { createSuspension } from '../domain/suspension';
import { makeLiftSuspension } from './lift-suspension';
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
  return { liftSuspension: makeLiftSuspension(deps), deps };
}
describe('liftSuspension', () => {
  it('refuses a non-admin actor', async () => {
    const { liftSuspension } = build();
    await expect(liftSuspension({ actor: member, userId })).rejects.toMatchObject({
      code: 'moderation.admin_only',
    });
  });
  it('lifts every active suspension and unbans at identity', async () => {
    const { liftSuspension, deps } = build();
    await deps.suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'permanent',
        reason: 'x',
        promptExcerpt: null,
        startsAt: deps.clock.now(),
        endsAt: null,
        createdBy: null,
      }),
    );
    await liftSuspension({ actor: admin, userId });
    expect(deps.identity.unbanned).toEqual([userId]);
    const [suspension] = await deps.suspensions.historyForUser(userId);
    expect(suspension?.liftedAt).not.toBeNull();
    expect(deps.events.all()).toMatchObject([{ action: 'unsuspended' }]);
  });
  it('is idempotent: unbanning with nothing active still records the action', async () => {
    const { liftSuspension, deps } = build();
    await liftSuspension({ actor: admin, userId });
    expect(deps.identity.unbanned).toEqual([userId]);
    expect(deps.events.all()).toHaveLength(1);
  });
});
