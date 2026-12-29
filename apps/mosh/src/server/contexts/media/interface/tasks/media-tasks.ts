import { z } from 'zod';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import { defineTaskHandler } from '@/server/kernel/interface/queue/task-handler';
import type { makeBackfillThumbnails } from '../../application/backfill-thumbnails';
import type { makeReapExpiredAssets } from '../../application/reap-expired-assets';
import { MEDIA_TASKS } from '../../application/tasks';
export type MediaTaskUseCases = {
  readonly reapExpiredAssets: ReturnType<typeof makeReapExpiredAssets>;
  readonly backfillThumbnails: ReturnType<typeof makeBackfillThumbnails>;
};
export function mediaTasks(useCases: MediaTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: MEDIA_TASKS.reapExpiredAssets,
      payload: z.object({}),
      async handle() {
        await useCases.reapExpiredAssets();
      },
    }),
    defineTaskHandler({
      spec: MEDIA_TASKS.backfillThumbnails,
      payload: z.object({ cursor: z.string().optional(), batchSize: z.number().int().positive().optional() }),
      async handle(payload) {
        await useCases.backfillThumbnails(payload);
      },
    }),
  ];
}
