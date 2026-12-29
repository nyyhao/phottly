import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { mediaTasks, type MediaTaskUseCases } from './media-tasks';
function harness(overrides: Partial<MediaTaskUseCases> = {}) {
  const calls: unknown[] = [];
  const useCases: MediaTaskUseCases = {
    reapExpiredAssets: async () => {
      calls.push('reapExpiredAssets');
      return { scanned: 0, reaped: 0, retained: 0, failed: 0 };
    },
    backfillThumbnails: async (command) => {
      calls.push({ backfillThumbnails: command });
      return { processed: 0, ready: 0, failed: 0, nextCursor: null };
    },
    ...overrides,
  };
  const tasks = new Map(mediaTasks(useCases).map((task) => [task.name, task]));
  const job: QueueJob = { attempt: 1, maxAttempts: 3, logger: recordingLogger(), schedule: async () => {} };
  const run = (name: string, payload: unknown) => (tasks.get(name) as RegisteredTask).run(payload, job);
  return { run, calls, tasks };
}
describe('media tasks', () => {
  it('registers both media tasks', () => {
    expect([...harness().tasks.keys()]).toEqual(['media.reap-expired-assets', 'media.backfill-thumbnails']);
  });
  it('runs reapExpiredAssets for the empty payload the crontab sends', async () => {
    const { run, calls } = harness();
    await run('media.reap-expired-assets', {});
    expect(calls).toEqual(['reapExpiredAssets']);
  });
  it('lets the use case’s error propagate, so the queue retries', async () => {
    const { run } = harness({
      reapExpiredAssets: async () => {
        throw new Error('db blip');
      },
    });
    await expect(run('media.reap-expired-assets', {})).rejects.toThrow('db blip');
  });
  describe('backfillThumbnails', () => {
    it('runs with an empty payload (the enqueue script’s first batch)', async () => {
      const { run, calls } = harness();
      await run('media.backfill-thumbnails', {});
      expect(calls).toEqual([{ backfillThumbnails: {} }]);
    });
    it('passes a cursor and batchSize through unchanged', async () => {
      const { run, calls } = harness();
      await run('media.backfill-thumbnails', { cursor: 'abc', batchSize: 10 });
      expect(calls).toEqual([{ backfillThumbnails: { cursor: 'abc', batchSize: 10 } }]);
    });
    it('drops a payload with a non-positive batchSize instead of running it', async () => {
      const { run, calls } = harness();
      await run('media.backfill-thumbnails', { batchSize: 0 });
      expect(calls).toEqual([]);
    });
  });
});
