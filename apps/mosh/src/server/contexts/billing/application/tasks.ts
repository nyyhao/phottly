import { taskSpec } from '@/server/kernel/application/tasks';
export const BILLING_TASKS = {
  scheduleDueGrants: taskSpec<Record<string, never>>({
    name: 'billing.schedule-due-grants',
    maxAttempts: 3,
    jobKey: () => 'billing:schedule-due-grants',
  }),
  grantSubscriptionCredits: taskSpec<{
    subscriptionId: string;
    periodStart: string;
  }>({
    name: 'billing.grant-subscription-credits',
    maxAttempts: 5,
    jobKey: ({ subscriptionId, periodStart }) => `grant:${subscriptionId}:${periodStart}`,
  }),
};
