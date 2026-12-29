import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import type { PushEvent } from '../domain/push-event';
import { makeSendPush } from './send-push';
import { fakeExpoPushSender, inMemoryPushTokens } from './testing/fakes';
const userId = 'user-1' as UserId;
const runId = 'run-1' as RunId;
const tx = {} as Transaction;
async function withToken(pushTokens: ReturnType<typeof inMemoryPushTokens>, token = 'expo-token') {
  await pushTokens.upsert(tx, {
    id: 'token-1',
    userId,
    token,
    platform: 'ios',
    deviceName: null,
    createdAt: new Date(),
    lastRegisteredAt: new Date(),
  });
}
describe('sendPush', () => {
  it('does nothing when the account has no registered device', async () => {
    const expo = fakeExpoPushSender();
    const deps = { uow: immediateUnitOfWork(), expo, pushTokens: inMemoryPushTokens() };
    await makeSendPush(deps)({
      userId,
      event: { type: 'run_finished', runId, outcome: 'completed', firstAssetId: null },
    });
    expect(expo.calls).toEqual([]);
  });
  it('sends the "ready" copy for a completed run, with the asset id in the deep-link data', async () => {
    const expo = fakeExpoPushSender();
    const pushTokens = inMemoryPushTokens();
    await withToken(pushTokens);
    const event: PushEvent = {
      type: 'run_finished',
      runId,
      outcome: 'completed',
      firstAssetId: 'asset-1' as AssetId,
    };
    await makeSendPush({ uow: immediateUnitOfWork(), expo, pushTokens })({ userId, event });
    expect(expo.calls).toMatchObject([
      {
        tokens: ['expo-token'],
        message: { title: 'Your generation is ready', data: { runId, assetId: 'asset-1' } },
      },
    ]);
  });
  it('sends the "failed" copy for a failed run', async () => {
    const expo = fakeExpoPushSender();
    const pushTokens = inMemoryPushTokens();
    await withToken(pushTokens);
    const event: PushEvent = { type: 'run_finished', runId, outcome: 'failed', firstAssetId: null };
    await makeSendPush({ uow: immediateUnitOfWork(), expo, pushTokens })({ userId, event });
    expect(expo.calls).toMatchObject([{ message: { title: 'Generation failed' } }]);
  });
  it('removes the tokens Expo reports invalid', async () => {
    const expo = fakeExpoPushSender({ invalidTokens: ['expo-token'] });
    const pushTokens = inMemoryPushTokens();
    await withToken(pushTokens);
    await makeSendPush({ uow: immediateUnitOfWork(), expo, pushTokens })({
      userId,
      event: { type: 'run_finished', runId, outcome: 'completed', firstAssetId: null },
    });
    expect(pushTokens.all()).toEqual([]);
  });
});
