import { taskSpec } from '@/server/kernel/application/tasks';
export type BackfillThumbnailsPayload = {
  readonly cursor?: string;
  readonly batchSize?: number;
};
export const MEDIA_TASKS = {
  reapExpiredAssets: taskSpec<Record<string, never>>({
    name: 'media.reap-expired-assets',
    maxAttempts: 3,
    jobKey: () => 'media:reap-expired-assets',
  }),
  backfillThumbnails: taskSpec<BackfillThumbnailsPayload>({
    name: 'media.backfill-thumbnails',
    maxAttempts: 5,
    jobKey: ({ cursor, batchSize }) => `media:backfill-thumbnails:${cursor ?? 'start'}:${batchSize ?? 'default'}`,
  }),
};
