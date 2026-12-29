import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { graphileJobQueue } from '@/server/kernel/infrastructure/queue/graphile-job-queue';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GENERATION_TASKS } from '../../application/tasks';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRunRepository } from './run-repository';
import { createStuckRunsPort } from './stuck-runs';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const stuckRuns = createStuckRunsPort(db);
const uow = createUnitOfWork(db);
const FAR_FUTURE = new Date('2099-01-01T00:00:00Z');
async function insertRun(
  overrides: Partial<NewGenerationRun> = {},
  options: {
    started?: boolean;
  } = {},
): Promise<RunId> {
  const run = GenerationRun.create(
    {
      id: randomUUID() as RunId,
      ownerId: owner,
      mode: 'posts',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input: {},
      renderModel: 'nano-banana-2',
      requestedOutputs: 2,
      pricing: {
        chargedCredits: 190,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: randomUUID() as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
      ...overrides,
    },
    new Date(),
  );
  if (options.started !== false) run.start(new Date());
  await uow.run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@stuck-runs.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('stuck runs query', () => {
  it('finds a running run with no queued or locked job for it', async () => {
    const runId = await insertRun();
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).toContainEqual(runId);
  });
  it('finds a queued run whose execute-run job was lost before the run ever started', async () => {
    const runId = await insertRun({}, { started: false });
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).toContainEqual(runId);
  });
  it('excludes a queued run whose execute-run job is still queued', async () => {
    const runId = await insertRun({}, { started: false });
    await uow.run((tx) =>
      graphileJobQueue.enqueue(tx, GENERATION_TASKS.executeRun.name, { runId }, { jobKey: `run:${runId}` }),
    );
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).not.toContainEqual(runId);
  });
  it('excludes a running run whose execute-run job is still queued', async () => {
    const runId = await insertRun();
    await uow.run((tx) =>
      graphileJobQueue.enqueue(tx, GENERATION_TASKS.executeRun.name, { runId }, { jobKey: `run:${runId}` }),
    );
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).not.toContainEqual(runId);
  });
  it('excludes a running run whose render-slot job is still queued, even without an execute-run job', async () => {
    const runId = await insertRun();
    await uow.run((tx) =>
      graphileJobQueue.enqueue(
        tx,
        GENERATION_TASKS.renderSlot.name,
        { runId, slotIndex: 1 },
        { jobKey: `run:${runId}:slot:1` },
      ),
    );
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).not.toContainEqual(runId);
  });
  it('excludes a run that is not running', async () => {
    const runId = await insertRun();
    await db.execute(sql`update generation.runs set status = 'completed', stage = null where id = ${runId}`);
    expect(await stuckRuns.findStuckRuns(FAR_FUTURE)).not.toContainEqual(runId);
  });
  it('excludes a running run updated after the cutoff', async () => {
    const runId = await insertRun();
    expect(await stuckRuns.findStuckRuns(new Date('2000-01-01T00:00:00Z'))).not.toContainEqual(runId);
  });
});
