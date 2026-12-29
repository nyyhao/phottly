import { z } from 'zod';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import { defineTaskHandler } from '@/server/kernel/interface/queue/task-handler';
import type { makePurgeExpiredHolds } from '../../application/purge-expired-holds';
import { MODERATION_TASKS } from '../../application/tasks';
export type ModerationTaskUseCases = {
  readonly purgeExpiredHolds: ReturnType<typeof makePurgeExpiredHolds>;
};
export function moderationTasks(useCases: ModerationTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: MODERATION_TASKS.purgeExpiredHolds,
      payload: z.object({}),
      async handle() {
        await useCases.purgeExpiredHolds();
      },
    }),
  ];
}
