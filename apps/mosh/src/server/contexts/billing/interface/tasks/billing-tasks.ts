import { z } from 'zod';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import { defineTaskHandler } from '@/server/kernel/interface/queue/task-handler';
import type { makeGrantDueSubscriptionCredits } from '../../application/grant-due-subscription-credits';
import type { makeScheduleDueGrants } from '../../application/schedule-due-grants';
import { BILLING_TASKS } from '../../application/tasks';
export type BillingTaskUseCases = {
  readonly scheduleDueGrants: ReturnType<typeof makeScheduleDueGrants>;
  readonly grantDueSubscriptionCredits: ReturnType<typeof makeGrantDueSubscriptionCredits>;
};
const grantSubscriptionCreditsPayload = z.object({ subscriptionId: z.string(), periodStart: z.iso.datetime() });
export function billingTasks(useCases: BillingTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: BILLING_TASKS.scheduleDueGrants,
      payload: z.object({}),
      async handle() {
        await useCases.scheduleDueGrants();
      },
    }),
    defineTaskHandler({
      spec: BILLING_TASKS.grantSubscriptionCredits,
      payload: grantSubscriptionCreditsPayload,
      async handle({ subscriptionId, periodStart }) {
        await useCases.grantDueSubscriptionCredits({ subscriptionId, periodStart: new Date(periodStart) });
      },
    }),
  ];
}
