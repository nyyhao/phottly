import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import type { OpsEvent } from '../domain/ops-event';
import { makeNotifyOps } from './notify-ops';
const event: OpsEvent = {
  type: 'upload_block',
  userId: 'user-1' as UserId,
  category: 'restricted-subject',
  severity: 'critical',
  reason: 'blocked upload',
};
function build() {
  const queue = recordingJobQueue();
  const uow = immediateUnitOfWork();
  const deps = { uow, queue, ids: sequentialIds() };
  return { notifyOps: makeNotifyOps(deps), queue, uow };
}
describe('notifyOps', () => {
  it('opens its own transaction and enqueues the ops event job', async () => {
    const { notifyOps, queue, uow } = build();
    await notifyOps(event);
    expect(uow.runs).toBe(1);
    expect(queue.jobs).toMatchObject([{ task: 'notifications.send-ops-event', payload: { event } }]);
  });
  it('enqueues on the caller-supplied transaction without opening its own', async () => {
    const { notifyOps, queue, uow } = build();
    await notifyOps(event, {} as Transaction);
    expect(uow.runs).toBe(0);
    expect(queue.jobs).toHaveLength(1);
  });
  it('gives every call a distinct notification id, so two events never collide on a job key', async () => {
    const { notifyOps, queue } = build();
    await notifyOps(event);
    await notifyOps(event);
    const keys = queue.jobs.map((job) => job.options.jobKey);
    expect(new Set(keys).size).toBe(2);
  });
});
