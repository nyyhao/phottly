import type { IdGenerator, JobQueue, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { OpsEvent } from '../domain/ops-event';
import { NOTIFICATIONS_TASKS } from './tasks';
export type NotifyOpsDeps = {
  readonly uow: UnitOfWork;
  readonly queue: JobQueue;
  readonly ids: IdGenerator;
};
export const makeNotifyOps =
  (deps: NotifyOpsDeps) =>
  async (event: OpsEvent, tx?: Transaction): Promise<void> => {
    const payload = { notificationId: deps.ids.newId(), event };
    if (tx) {
      await enqueueTask(deps.queue, tx, NOTIFICATIONS_TASKS.sendOpsEvent, payload);
    } else {
      await deps.uow.run((t) => enqueueTask(deps.queue, t, NOTIFICATIONS_TASKS.sendOpsEvent, payload));
    }
  };
