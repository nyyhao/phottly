import { taskSpec } from '@/server/kernel/application/tasks';
export const MODERATION_TASKS = {
  purgeExpiredHolds: taskSpec<Record<string, never>>({
    name: 'moderation.purge-expired-holds',
    maxAttempts: 3,
    jobKey: () => 'moderation:purge-expired-holds',
  }),
};
