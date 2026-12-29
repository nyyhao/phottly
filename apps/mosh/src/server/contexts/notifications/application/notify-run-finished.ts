import type { IdGenerator, JobQueue, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { allowsPush } from '../domain/push-preference';
import type { PushEvent } from '../domain/push-event';
import { NOTIFICATIONS_TASKS } from './tasks';
import type { PushPreferencesRepository } from './ports';
export type NotifyRunFinishedCommand = {
  readonly userId: UserId;
  readonly runId: RunId;
  readonly outcome: 'completed' | 'failed';
  readonly firstAssetId: AssetId | null;
};
export type NotifyRunFinishedDeps = {
  readonly uow: UnitOfWork;
  readonly queue: JobQueue;
  readonly preferences: PushPreferencesRepository;
  readonly ids: IdGenerator;
};
export const makeNotifyRunFinished =
  (deps: NotifyRunFinishedDeps) =>
  async (command: NotifyRunFinishedCommand, tx?: Transaction): Promise<void> => {
    const event: PushEvent = {
      type: 'run_finished',
      runId: command.runId,
      outcome: command.outcome,
      firstAssetId: command.firstAssetId,
    };
    const preference = await deps.preferences.get(command.userId);
    if (!allowsPush(preference, event)) return;
    const payload = { notificationId: deps.ids.newId(), userId: command.userId, event };
    if (tx) {
      await enqueueTask(deps.queue, tx, NOTIFICATIONS_TASKS.sendPush, payload);
    } else {
      await deps.uow.run((t) => enqueueTask(deps.queue, t, NOTIFICATIONS_TASKS.sendPush, payload));
    }
  };
