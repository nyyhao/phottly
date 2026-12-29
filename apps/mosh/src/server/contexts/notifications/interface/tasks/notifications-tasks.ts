import type { RegisteredTask } from '@/server/kernel/application/tasks';
import { defineTaskHandler } from '@/server/kernel/interface/queue/task-handler';
import type { makeSendOpsEvent } from '../../application/send-ops-event';
import type { makeSendPush } from '../../application/send-push';
import { NOTIFICATIONS_TASKS } from '../../application/tasks';
import { sendOpsEventPayloadSchema, sendPushPayloadSchema } from './payload';
export type NotificationsTaskUseCases = {
  readonly sendPush: ReturnType<typeof makeSendPush>;
  readonly sendOpsEvent: ReturnType<typeof makeSendOpsEvent>;
};
export function notificationsTasks(useCases: NotificationsTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: NOTIFICATIONS_TASKS.sendPush,
      payload: sendPushPayloadSchema,
      async handle({ userId, event }) {
        await useCases.sendPush({ userId, event });
      },
    }),
    defineTaskHandler({
      spec: NOTIFICATIONS_TASKS.sendOpsEvent,
      payload: sendOpsEventPayloadSchema,
      async handle({ event }) {
        await useCases.sendOpsEvent(event);
      },
    }),
  ];
}
