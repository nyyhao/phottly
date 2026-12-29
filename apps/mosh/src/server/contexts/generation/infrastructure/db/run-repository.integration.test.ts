import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRunRepository } from './run-repository';
const { db, close } = connectTestDatabase();
const repository = createRunRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const t0 = new Date('2026-09-16T12:00:00.000Z');
const t1 = new Date('2026-09-16T12:00:05.000Z');
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@runs.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function newRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
  return {
    id: randomUUID() as RunId,
    ownerId: owner,
    mode: 'posts',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: null,
    origin: 'web',
    clientRequestId: null,
    input: { prompt: 'coast', nested: { list: [1, 2] } },
    renderModel: 'nano-banana-2',
    requestedOutputs: 3,
    pricing: {
      chargedCredits: 265,
      planningFeeCredits: 40,
      perOutputCredits: 75,
      chargeEntryId: randomUUID() as LedgerEntryId,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
describe('run repository', () => {
  it('stores a new run and loads it back identically', async () => {
    const run = GenerationRun.create(newRun(), t0);
    await uow.run((tx) => repository.insert(tx, run));
    const loaded = await uow.run((tx) => repository.getForUpdate(tx, run.id));
    expect(loaded?.toState()).toEqual(run.toState());
  });
  it('saves transitions of the run and its slots', async () => {
    const run = GenerationRun.create(newRun(), t0);
    await uow.run((tx) => repository.insert(tx, run));
    await uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      stored.start(t0);
      stored.applyPlans(
        [
          { title: 'A', plan: { prompt: 'a' } },
          { title: 'B', plan: { prompt: 'b' } },
        ],
        'skip_and_refund',
        t1,
      );
      stored.beginSlotRender(0, t1);
      stored.failSlot(0, 'provider_error', t1);
      stored.beginSlotRender(1, t1);
      stored.failSlot(1, 'timeout', t1);
      stored.finalize(t1);
      stored.recordRefund(randomUUID() as LedgerEntryId);
      await repository.save(tx, stored);
      return stored;
    });
    const loaded = (await uow.run((tx) => repository.getForUpdate(tx, run.id)))!;
    expect(loaded.toState()).toMatchObject({
      status: 'failed',
      stage: null,
      finishedAt: t1,
      failure: { code: 'provider_error' },
      pricing: { refundEntryId: expect.any(String) },
    });
    expect(loaded.slots.map((slot) => [slot.status, slot.title, slot.failureCode])).toEqual([
      ['failed', 'A', 'provider_error'],
      ['failed', 'B', 'timeout'],
      ['skipped', null, 'planning_failed'],
    ]);
    const counts = await db.execute<{
      delivered_outputs: number;
      requested_outputs: number;
    }>(sql`select delivered_outputs, requested_outputs from generation.runs where id = ${run.id}`);
    expect(counts.rows[0]).toEqual({ delivered_outputs: 0, requested_outputs: 3 });
  });
  it('finds a run by its client request id, and refuses a second one with the same id', async () => {
    const clientRequestId = `req-${randomUUID()}`;
    const run = GenerationRun.create(newRun({ clientRequestId }), t0);
    await uow.run((tx) => repository.insert(tx, run));
    expect((await repository.findByClientRequestId(owner, clientRequestId))?.id).toBe(run.id);
    expect(await repository.findByClientRequestId(randomUUID() as UserId, clientRequestId)).toBeNull();
    const duplicate = GenerationRun.create(newRun({ clientRequestId }), t0);
    await expect(uow.run((tx) => repository.insert(tx, duplicate))).rejects.toMatchObject({
      code: 'generation.duplicate_request',
    });
  });
  it('makes writers of one run take turns', async () => {
    const run = GenerationRun.create(
      newRun({ requestedOutputs: 2, pricing: { ...newRun().pricing, chargedCredits: 190 } }),
      t0,
    );
    await uow.run(async (tx) => {
      run.start(t0);
      run.applyPlans(
        [
          { title: null, plan: null },
          { title: null, plan: null },
        ],
        'skip_and_refund',
        t0,
      );
      await repository.insert(tx, run);
    });
    const output = randomUUID() as AssetId;
    await db.execute(sql`
      insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type, thumbnail_status)
      values (${output}, ${owner}, 'image', 'generation', 'output', ${`test/${output}.jpg`}, 'image/jpeg', 'none')
    `);
    let releaseFirst!: () => void;
    const firstHoldsLock = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const events: string[] = [];
    const first = uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      events.push('first locked');
      await firstHoldsLock;
      stored.beginSlotRender(0, t1);
      stored.deliverSlot(0, output, t1);
      await repository.save(tx, stored);
      events.push('first saved');
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      events.push(`second read slot 0 as ${stored.slots[0]!.status}`);
      stored.cancel('owner', t1);
      await repository.save(tx, stored);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(['first locked', 'first saved', 'second read slot 0 as delivered']);
    const loaded = (await uow.run((tx) => repository.getForUpdate(tx, run.id)))!;
    expect(loaded.slots.map((slot) => slot.status)).toEqual(['delivered', 'cancelled']);
  });
});
