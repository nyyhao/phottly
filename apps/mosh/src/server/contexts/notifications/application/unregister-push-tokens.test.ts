import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeUnregisterPushTokens } from './unregister-push-tokens';
import { inMemoryPushTokens } from './testing/fakes';
const user: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const tx = {} as Transaction;
function build() {
  const pushTokens = inMemoryPushTokens();
  const deps = { uow: immediateUnitOfWork(), pushTokens };
  return { unregisterPushTokens: makeUnregisterPushTokens(deps), pushTokens };
}
describe('unregisterPushTokens', () => {
  it('refuses a non-user actor', async () => {
    const { unregisterPushTokens } = build();
    await expect(unregisterPushTokens({ actor: { kind: 'system', name: 'worker' } })).rejects.toMatchObject({
      code: 'notifications.actor_not_user',
    });
  });
  it('removes only the named tokens', async () => {
    const { unregisterPushTokens, pushTokens } = build();
    await pushTokens.upsert(tx, {
      id: '1',
      userId: user.userId,
      token: 'a',
      platform: 'ios',
      deviceName: null,
      createdAt: new Date(),
      lastRegisteredAt: new Date(),
    });
    await pushTokens.upsert(tx, {
      id: '2',
      userId: user.userId,
      token: 'b',
      platform: 'ios',
      deviceName: null,
      createdAt: new Date(),
      lastRegisteredAt: new Date(),
    });
    await unregisterPushTokens({ actor: user, tokens: ['a'] });
    expect(pushTokens.all().map((row) => row.token)).toEqual(['b']);
  });
  it('removes every token when none are named', async () => {
    const { unregisterPushTokens, pushTokens } = build();
    await pushTokens.upsert(tx, {
      id: '1',
      userId: user.userId,
      token: 'a',
      platform: 'android',
      deviceName: null,
      createdAt: new Date(),
      lastRegisteredAt: new Date(),
    });
    await unregisterPushTokens({ actor: user });
    expect(pushTokens.all()).toEqual([]);
  });
});
