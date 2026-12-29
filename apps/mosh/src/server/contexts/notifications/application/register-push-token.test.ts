import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRegisterPushToken } from './register-push-token';
import { inMemoryPushTokens } from './testing/fakes';
const user: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const system: Actor = { kind: 'system', name: 'worker' };
function build() {
  const deps = {
    uow: immediateUnitOfWork(),
    pushTokens: inMemoryPushTokens(),
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
  };
  return { registerPushToken: makeRegisterPushToken(deps), deps };
}
describe('registerPushToken', () => {
  it('refuses a non-user actor', async () => {
    const { registerPushToken } = build();
    await expect(
      registerPushToken({ actor: system, token: 'expo-token', platform: 'ios', deviceName: null }),
    ).rejects.toMatchObject({ code: 'notifications.actor_not_user' });
  });
  it('stores a new token for the actor', async () => {
    const { registerPushToken, deps } = build();
    await registerPushToken({ actor: user, token: 'expo-token', platform: 'ios', deviceName: 'iPhone' });
    expect(deps.pushTokens.all()).toMatchObject([
      { userId: user.userId, token: 'expo-token', platform: 'ios', deviceName: 'iPhone' },
    ]);
  });
  it('re-registering the same token updates it in place instead of duplicating', async () => {
    const { registerPushToken, deps } = build();
    await registerPushToken({ actor: user, token: 'expo-token', platform: 'ios', deviceName: 'old name' });
    deps.clock.advance(1000);
    await registerPushToken({ actor: user, token: 'expo-token', platform: 'ios', deviceName: 'new name' });
    expect(deps.pushTokens.all()).toHaveLength(1);
    expect(deps.pushTokens.all()[0]).toMatchObject({ deviceName: 'new name' });
  });
});
