import type { Clock, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import { dueSubscriptionGrants } from '../domain/models/subscription-grants';
import type { SubscriptionRepository } from './ports';
import { BILLING_TASKS } from './tasks';
export type ScheduleDueGrantsDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly queue: JobQueue;
  readonly clock: Clock;
};
export type ScheduleDueGrantsResult = {
  readonly subscriptionsScanned: number;
  readonly jobsEnqueued: number;
};
export const makeScheduleDueGrants =
  (deps: ScheduleDueGrantsDeps) => async (): Promise<ScheduleDueGrantsResult> => {
    const now = deps.clock.now();
    const active = await deps.subscriptions.listActive(now);
    let jobsEnqueued = 0;
    await deps.uow.run(async (tx) => {
      for (const subscription of active) {
        for (const grant of dueSubscriptionGrants(subscription, now)) {
          await enqueueTask(deps.queue, tx, BILLING_TASKS.grantSubscriptionCredits, {
            subscriptionId: subscription.id,
            periodStart: grant.periodStart.toISOString(),
          });
          jobsEnqueued += 1;
        }
      }
    });
    return { subscriptionsScanned: active.length, jobsEnqueued };
  };
