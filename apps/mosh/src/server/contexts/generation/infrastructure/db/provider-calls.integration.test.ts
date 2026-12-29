import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { uuidV7Generator } from '@/server/kernel/infrastructure/system';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun } from '../../domain/run/generation-run';
import { createProviderCalls, type ProviderGroupLimits } from './provider-calls';
import { createRunRepository } from './run-repository';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const limits: ProviderGroupLimits = { image: 2, kling_video: 1, seedance_video: 1, grok_video: 1 };
const expectedProvider = () => 'poyo' as const;
async function newRun(outputs: number): Promise<RunId> {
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
      requestedOutputs: outputs,
      pricing: {
        chargedCredits: 40 + 75 * outputs,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: randomUUID() as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date(),
  );
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@calls.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('provider calls', () => {
  it('reopens the same call for a slot, with the task it submitted', async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(1);
    const first = await calls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    expect(first).toEqual({ callId: expect.any(String), submitted: null });
    await calls.recordSubmitted(first!.callId, { provider: 'kie', taskId: 'task-9', isFallback: true });
    const again = await calls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    expect(again).toEqual({
      callId: first!.callId,
      submitted: { provider: 'kie', taskId: 'task-9', isFallback: true },
    });
    await calls.closeRenderCall(first!.callId, 'succeeded');
    const row = await db.execute<{
      status: string;
      attempt: number;
      finished: boolean;
    }>(
      sql`select status, attempt, finished_at is not null as finished from generation.provider_calls where id = ${first!.callId}`,
    );
    expect(row.rows[0]).toEqual({ status: 'succeeded', attempt: 1, finished: true });
  });
  it('holds a provider group to its limit across concurrent opens, and frees capacity on close', async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(5);
    const opened = await Promise.all(
      [0, 1, 2, 3, 4].map((slotIndex) => calls.openRenderCall({ runId, slotIndex, model: 'nano-banana-2' })),
    );
    const granted = opened.filter((call) => call !== null);
    expect(granted).toHaveLength(2);
    const otherRun = await newRun(1);
    expect(await calls.openRenderCall({ runId: otherRun, slotIndex: 0, model: 'gpt-image-2-5-flare' })).toBeNull();
    const videoRun = await newRun(1);
    expect(await calls.openRenderCall({ runId: videoRun, slotIndex: 0, model: 'kling-3-0-video' })).not.toBeNull();
    await calls.closeRenderCall(granted[0]!.callId, 'failed', 'provider_error');
    expect(await calls.openRenderCall({ runId: otherRun, slotIndex: 0, model: 'nano-banana-2' })).toEqual({
      callId: expect.any(String),
      submitted: null,
    });
  });
  it('counts attempts per slot', async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(1);
    const first = await calls.openRenderCall({ runId, slotIndex: 0, model: 'seedream-5-pro' });
    await calls.closeRenderCall(first!.callId, 'failed');
    const second = await calls.openRenderCall({ runId, slotIndex: 0, model: 'seedream-5-pro' });
    const rows = await db.execute<{
      attempt: number;
    }>(sql`select attempt from generation.provider_calls where id = ${second!.callId}`);
    expect(rows.rows[0]?.attempt).toBe(2);
  });
  it("closes only the named slot's open call, and leaves an already-closed call alone", async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(2);
    const slot0 = await calls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    const slot1 = await calls.openRenderCall({ runId, slotIndex: 1, model: 'nano-banana-2' });
    await calls.closeRenderCall(slot1!.callId, 'succeeded');
    await createUnitOfWork(db).run((tx) => calls.closeOpenRenderCalls(tx, runId, 0, 'failed'));
    const rows = await db.execute<{
      id: string;
      status: string;
    }>(sql`select id, status from generation.provider_calls where run_id = ${runId} order by slot_index`);
    expect(rows.rows).toEqual([
      { id: slot0!.callId, status: 'failed' },
      { id: slot1!.callId, status: 'succeeded' },
    ]);
  });
  it('closes every open call of a run when no slot is named, for a whole-run cancel', async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(2);
    await calls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await calls.openRenderCall({ runId, slotIndex: 1, model: 'nano-banana-2' });
    await createUnitOfWork(db).run((tx) => calls.closeOpenRenderCalls(tx, runId, null, 'cancelled'));
    const rows = await db.execute<{
      status: string;
    }>(sql`select status from generation.provider_calls where run_id = ${runId}`);
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows.every((row) => row.status === 'cancelled')).toBe(true);
  });
  it('lists only cancelled render calls that recorded a submitted task, for cancelProviderTasks', async () => {
    await db.execute(sql`update generation.provider_calls set status = 'cancelled' where status = 'submitted'`);
    const calls = createProviderCalls(db, uuidV7Generator, limits, expectedProvider);
    const runId = await newRun(3);
    const withTask = await calls.openRenderCall({ runId, slotIndex: 0, model: 'nano-banana-2' });
    await calls.recordSubmitted(withTask!.callId, { provider: 'poyo', taskId: 'task-42', isFallback: false });
    await createUnitOfWork(db).run((tx) => calls.closeOpenRenderCalls(tx, runId, 0, 'cancelled'));
    await calls.openRenderCall({ runId, slotIndex: 1, model: 'nano-banana-2' });
    await createUnitOfWork(db).run((tx) => calls.closeOpenRenderCalls(tx, runId, 1, 'cancelled'));
    const succeeded = await calls.openRenderCall({ runId, slotIndex: 2, model: 'nano-banana-2' });
    await calls.recordSubmitted(succeeded!.callId, { provider: 'kie', taskId: 'task-43', isFallback: true });
    await calls.closeRenderCall(succeeded!.callId, 'succeeded');
    const cancelled = await calls.listCancelledRenderCalls(runId);
    expect(cancelled).toEqual([{ slotIndex: 0, provider: 'poyo', taskId: 'task-42' }]);
  });
});
