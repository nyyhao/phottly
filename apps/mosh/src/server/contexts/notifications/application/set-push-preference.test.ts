import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeSetPushPreference } from './set-push-preference';
import { inMemoryPushPreferences } from './testing/fakes';
const user: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
function build() {
  const preferences = inMemoryPushPreferences();
  const deps = { uow: immediateUnitOfWork(), preferences };
  return { setPushPreference: makeSetPushPreference(deps), preferences };
}
describe('setPushPreference', () => {
  it('refuses a non-user actor', async () => {
    const { setPushPreference } = build();
    await expect(
      setPushPreference({ actor: { kind: 'system', name: 'worker' }, runFinished: false }),
    ).rejects.toMatchObject({
      code: 'notifications.actor_not_user',
    });
  });
  it('stores the preference for the actor', async () => {
    const { setPushPreference, preferences } = build();
    await setPushPreference({ actor: user, runFinished: false });
    expect(await preferences.get(user.userId)).toMatchObject({ runFinished: false });
  });
});
