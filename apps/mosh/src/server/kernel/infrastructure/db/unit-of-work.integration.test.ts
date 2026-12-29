import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { graphileJobQueue } from '../queue/graphile-job-queue';
import { connectTestDatabase } from '../../testing/integration/database';
import { createUnitOfWork } from './unit-of-work';
const { db, close } = connectTestDatabase();
async function jobsWithKey(jobKey: string): Promise<number> {
  const result = await db.execute<{
    count: string;
  }>(sql`select count(*)::text as count from graphile_worker.jobs where key = ${jobKey}`);
  return Number(result.rows[0]?.count ?? 0);
}
beforeAll(async () => {
  await db.execute(
    sql`select graphile_worker.remove_job(key) from graphile_worker.jobs where key like 'kernel-test:%'`,
  );
});
afterAll(async () => {
  await db.execute(
    sql`select graphile_worker.remove_job(key) from graphile_worker.jobs where key like 'kernel-test:%'`,
  );
  await close();
});
describe('unit of work + graphile job queue', () => {
  it('creates the job when the transaction commits', async () => {
    const uow = createUnitOfWork(db);
    await uow.run(async (tx) => {
      await graphileJobQueue.enqueue(tx, 'kernel.test-task', { hello: 'world' }, { jobKey: 'kernel-test:commit' });
    });
    expect(await jobsWithKey('kernel-test:commit')).toBe(1);
  });
  it('leaves no job behind when the transaction rolls back', async () => {
    const uow = createUnitOfWork(db);
    await expect(
      uow.run(async (tx) => {
        await graphileJobQueue.enqueue(tx, 'kernel.test-task', {}, { jobKey: 'kernel-test:rollback' });
        throw new Error('use case failed after enqueue');
      }),
    ).rejects.toThrow('use case failed after enqueue');
    expect(await jobsWithKey('kernel-test:rollback')).toBe(0);
  });
  it('deduplicates by job key', async () => {
    const uow = createUnitOfWork(db);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await uow.run((tx) =>
        graphileJobQueue.enqueue(tx, 'kernel.test-task', { attempt }, { jobKey: 'kernel-test:dedupe' }),
      );
    }
    expect(await jobsWithKey('kernel-test:dedupe')).toBe(1);
  });
});
