import { taskSpec } from '@/server/kernel/application/tasks';
import type { UserId } from '@/server/kernel/domain/brand';
import type { OpsEvent } from '../domain/ops-event';
import type { PushEvent } from '../domain/push-event';
export const NOTIFICATIONS_TASKS = {
  sendPush: taskSpec<{
    notificationId: string;
    userId: UserId;
    event: PushEvent;
  }>({
    name: 'notifications.send-push',
    maxAttempts: 3,
    jobKey: ({ notificationId }) => `notifications:push:${notificationId}`,
  }),
  sendOpsEvent: taskSpec<{
    notificationId: string;
    event: OpsEvent;
  }>({
    name: 'notifications.send-ops-event',
    maxAttempts: 3,
    jobKey: ({ notificationId }) => `notifications:ops:${notificationId}`,
  }),
};
