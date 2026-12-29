import type { CronItem } from 'graphile-worker';
import { z } from 'zod';
import { BILLING_TASKS } from '@/server/contexts/billing';
import { GENERATION_TASKS } from '@/server/contexts/generation';
import { MEDIA_TASKS } from '@/server/contexts/media';
import { MODERATION_TASKS } from '@/server/contexts/moderation';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import type { App } from './app';
export const workerConfig = defineConfig(
  'worker',
  z.object({
    WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  }),
);
export function workerTasks(app: App): readonly RegisteredTask[] {
  return app.tasks;
}
export const WORKER_CRONTAB: readonly CronItem[] = [
  { match: '*/5 * * * *', task: BILLING_TASKS.scheduleDueGrants.name },
  { match: '0 * * * *', task: MEDIA_TASKS.reapExpiredAssets.name },
  { match: '0 */12 * * *', task: MODERATION_TASKS.purgeExpiredHolds.name },
  { match: '*/10 * * * *', task: GENERATION_TASKS.sweepStuckRuns.name },
];
