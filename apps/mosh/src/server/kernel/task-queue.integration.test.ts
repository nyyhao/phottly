import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { runOnce } from 'graphile-worker';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { taskSpec } from './application/tasks';
import { defineTaskHandler } from './interface/queue/task-handler';
import { recordingLogger } from './testing/fakes';
import { connectTestDatabase, TEST_DATABASE_URL } from './testing/integration/database';
import { graphileJobQueue } from './infrastructure/queue/graphile-job-queue';
import { toGraphileTaskList } from './infrastructure/queue/graphile-task-list';
import { createUnitOfWork } from './infrastructure/db/unit-of-work';
const { db, close } = connectTestDatabase();
afterAll(async () => {
  await db.execute(
    sql`select graphile_worker.remove_job(key) from graphile_worker.jobs where key like 'kernel-task-test:%'`,
  );
  await close();
});
const spec = taskSpec<{
  id: string;
}>({
  name: 'kernel.test-reschedule',
  maxAttempts: 2,
  jobKey: ({ id }) => `kernel-task-test:${id}`,
});
describe('graphile task list', () => {
  it('runs a registered task, lets it run again later without spending an attempt, and drops bad payloads', async () => {
    const id = randomUUID();
    const runs: {
      attempt: number;
      isLastAttempt: boolean;
    }[] = [];
    const logger = recordingLogger();
    const handler = defineTaskHandler({
      spec,
      payload: z.object({ id: z.uuid() }),
      async handle(_payload, run) {
        runs.push({ attempt: run.attempt, isLastAttempt: run.isLastAttempt });
        if (runs.length === 1) await run.retryLater(0);
      },
    });
    const uow = createUnitOfWork(db);
    await uow.run((tx) =>
      graphileJobQueue.enqueue(tx, spec.name, { id }, { jobKey: spec.jobKey({ id }), maxAttempts: 2 }),
    );
    await uow.run((tx) =>
      graphileJobQueue.enqueue(
        tx,
        spec.name,
        { id: 'not-a-uuid' },
        { jobKey: 'kernel-task-test:bad', maxAttempts: 2 },
      ),
    );
    await runOnce({
      connectionString: TEST_DATABASE_URL,
      taskList: toGraphileTaskList([handler], logger),
      noHandleSignals: true,
    });
    await runOnce({
      connectionString: TEST_DATABASE_URL,
      taskList: toGraphileTaskList([handler], logger),
      noHandleSignals: true,
    });
    expect(runs).toEqual([
      { attempt: 1, isLastAttempt: false },
      { attempt: 1, isLastAttempt: false },
    ]);
    expect(logger.records.filter((record) => record.level === 'error').map((record) => record.message)).toEqual([
      'Dropped a job whose payload does not match its task',
    ]);
    const left = await db.execute<{
      count: string;
    }>(sql`select count(*)::text as count from graphile_worker.jobs where key like 'kernel-task-test:%'`);
    expect(left.rows[0]?.count).toBe('0');
  });
  it('refuses to register the same task twice', () => {
    const handler = defineTaskHandler({ spec, payload: z.object({ id: z.string() }), handle: async () => {} });
    expect(() => toGraphileTaskList([handler, handler], recordingLogger())).toThrow(/registered twice/);
  });
});
