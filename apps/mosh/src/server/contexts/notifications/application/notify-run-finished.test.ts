import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeNotifyRunFinished } from './notify-run-finished';
import { inMemoryPushPreferences } from './testing/fakes';
const userId = 'user-1' as UserId;
const runId = 'run-1' as RunId;
function build() {
  const queue = recordingJobQueue();
  const preferences = inMemoryPushPreferences();
  const deps = { uow: immediateUnitOfWork(), queue, preferences, ids: sequentialIds() };
  return { notifyRunFinished: makeNotifyRunFinished(deps), queue, preferences };
}
describe('notifyRunFinished', () => {
  it('enqueues a send-push job for an account with the default preference', async () => {
    const { notifyRunFinished, queue } = build();
    await notifyRunFinished({ userId, runId, outcome: 'completed', firstAssetId: null });
    expect(queue.jobs).toMatchObject([
      { task: 'notifications.send-push', payload: { userId, event: { type: 'run_finished' } } },
    ]);
  });
  it('does not enqueue anything for an account that opted out', async () => {
    const { notifyRunFinished, queue, preferences } = build();
    await preferences.upsert({} as Transaction, userId, { runFinished: false });
    await notifyRunFinished({ userId, runId, outcome: 'completed', firstAssetId: null });
    expect(queue.jobs).toEqual([]);
  });
  it('enqueues on the caller-supplied transaction when given one', async () => {
    const { notifyRunFinished, queue } = build();
    const tx = {} as Transaction;
    await notifyRunFinished({ userId, runId, outcome: 'failed', firstAssetId: null }, tx);
    expect(queue.jobs).toHaveLength(1);
  });
});
