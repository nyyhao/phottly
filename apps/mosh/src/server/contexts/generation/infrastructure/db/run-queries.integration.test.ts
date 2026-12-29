import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { uuidV7Generator } from '@/server/kernel/infrastructure/system';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createProviderCalls } from './provider-calls';
import { createAdminRunQueries, createRunQueries } from './run-queries';
import { createRunRepository } from './run-repository';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const stranger = randomUUID() as UserId;
const queries = createRunQueries(db);
const admin = createAdminRunQueries(db);
async function insertRun(overrides: Partial<NewGenerationRun> = {}): Promise<RunId> {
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
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
beforeAll(async () => {
  for (const id of [owner, stranger]) {
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@queries.example`}, '{"provider":"google"}')`,
    );
  }
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id in (${owner}, ${stranger})`);
  await close();
});
describe('run queries', () => {
  it("reads the owner's run with its slots, and never another owner's", async () => {
    const mine = await insertRun();
    const theirs = await insertRun({ ownerId: stranger });
    expect((await queries.getRun(owner, mine))?.slots).toHaveLength(2);
    expect(await queries.getRun(owner, theirs)).toBeNull();
    expect((await queries.getAnyRun(theirs))?.ownerId).toBe(stranger);
  });
  it('pages newest first without skipping runs that share a timestamp', async () => {
    const ids = [
      await insertRun({ surface: 'ugc', mode: 'ugc_reaction' }),
      await insertRun({ surface: 'ugc', mode: 'ugc_reaction' }),
      await insertRun({ surface: 'ugc', mode: 'ugc_reaction' }),
    ];
    await db.execute(
      sql`update generation.runs set created_at = '2026-09-16 12:00:00.123456+00' where id in (${ids[0]!}, ${ids[1]!}, ${ids[2]!})`,
    );
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await queries.listRuns(owner, { surface: 'ugc', limit: 2, cursor });
      seen.push(...page.items.map((run) => run.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect([...seen].sort()).toEqual([...ids].sort());
    expect(seen).toEqual([...ids].sort().reverse());
  });
  it('filters by status and subject', async () => {
    const queued = await insertRun({ surface: 'inspiration', mode: 'inspiration' });
    const page = await queries.listRuns(owner, { surface: 'inspiration', status: 'queued', limit: 10 });
    expect(page.items.map((run) => run.id)).toContain(queued);
    expect(
      (await queries.listRuns(owner, { surface: 'inspiration', status: 'completed', limit: 10 })).items,
    ).toEqual([]);
  });
});
describe('admin run queries', () => {
  it('lists runs of every owner by status', async () => {
    const theirs = await insertRun({ ownerId: stranger });
    const page = await admin.listQueue({ status: 'queued', ownerId: stranger, limit: 50 });
    expect(page.items.map((run) => run.id)).toContain(theirs);
  });
  it('traces a run with its provider calls, and counts usage', async () => {
    const runId = await insertRun();
    const calls = createProviderCalls(
      db,
      uuidV7Generator,
      { image: 1000, kling_video: 1, seedance_video: 1, grok_video: 1 },
      () => 'poyo',
    );
    const call = await calls.openRenderCall({ runId, slotIndex: 1, model: 'nano-banana-2' });
    await calls.recordSubmitted(call!.callId, { provider: 'poyo', taskId: 'task-1', isFallback: false });
    await calls.closeRenderCall(call!.callId, 'failed', 'provider_error');
    const trace = await admin.getRunTrace(runId);
    expect(trace?.providerCalls).toEqual([
      expect.objectContaining({
        slotIndex: 1,
        provider: 'poyo',
        status: 'failed',
        taskId: 'task-1',
        errorCode: 'provider_error',
      }),
    ]);
    const usage = await admin.providerUsage(new Date(Date.now() - 60000));
    expect(usage).toContainEqual({ provider: 'poyo', status: 'failed', count: expect.any(Number) });
  });
});
