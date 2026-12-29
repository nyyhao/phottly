import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeGetRun } from './get-run';
import { makeListRuns } from './list-runs';
import { fakeMedia, inMemoryRunQueries, inMemoryRuns } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const t1 = new Date('2026-09-16T12:00:00Z');
const t2 = new Date('2026-09-16T12:01:00Z');
const t3 = new Date('2026-09-16T12:02:00Z');
function baseRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
  return {
    id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
    ownerId: owner,
    mode: 'posts',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: persona,
    origin: 'web',
    clientRequestId: null,
    input: {},
    renderModel: 'nano-banana-2',
    requestedOutputs: 1,
    pricing: {
      chargedCredits: 75,
      planningFeeCredits: 0,
      perOutputCredits: 75,
      chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
function deliveredRun(overrides: Partial<NewGenerationRun> = {}, createdAt: Date = t1): GenerationRun {
  const run = GenerationRun.create(baseRun(overrides), createdAt);
  run.start(createdAt);
  run.applyPlans([{ title: 'Scene 0', plan: { prompt: 'p0' } }], 'skip_and_refund', createdAt);
  run.beginSlotRender(0, createdAt);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f1' as AssetId, createdAt);
  run.finalize(createdAt);
  return run;
}
function setup() {
  const runs = inMemoryRuns();
  const runQueries = inMemoryRunQueries(runs);
  const media = fakeMedia();
  const getRun = makeGetRun({ runQueries, media });
  const listRuns = makeListRuns({ runQueries, media });
  return { runs, media, getRun, listRuns };
}
describe('getRun', () => {
  it('returns the run with its slot delivery URL', async () => {
    const { runs, getRun } = setup();
    const run = deliveredRun();
    await runs.insert({} as never, run);
    const view = await getRun(user, run.id);
    expect(view).toMatchObject({
      id: run.id,
      mode: 'posts',
      surface: 'studio',
      subjectPersonaId: persona,
      status: 'completed',
      deliveredCount: 1,
      chargedCredits: 75,
      refundedCredits: 0,
    });
    expect(view.slots).toEqual([
      expect.objectContaining({
        index: 0,
        status: 'delivered',
        deliveryUrl: 'https://delivery.example/0190a000-0000-7000-8000-0000000000f1',
      }),
    ]);
  });
  it('reports the credits a recorded refund paid back', async () => {
    const { runs, getRun } = setup();
    const run = GenerationRun.create(baseRun({ id: '0190a000-0000-7000-8000-0000000000a2' as RunId }), t1);
    run.start(t1);
    run.applyPlans([{ title: 'Scene 0', plan: { prompt: 'p0' } }], 'skip_and_refund', t1);
    run.beginSlotRender(0, t1);
    run.failSlot(0, 'provider_error', t1);
    run.finalize(t1);
    await runs.insert({} as never, run);
    expect(await getRun(user, run.id)).toMatchObject({ status: 'failed', refundedCredits: 0 });
    run.recordRefund('ledger-9' as LedgerEntryId);
    await runs.save({} as never, run);
    expect(await getRun(user, run.id)).toMatchObject({ status: 'failed', refundedCredits: 75 });
  });
  it('is not_found for a run that does not exist', async () => {
    const { getRun } = setup();
    await expect(getRun(user, '0190a000-0000-7000-8000-000000009999' as RunId)).rejects.toMatchObject({
      code: 'generation.run_not_found',
    });
  });
  it("is not_found for another owner's run", async () => {
    const { runs, getRun } = setup();
    const run = deliveredRun({ ownerId: stranger });
    await runs.insert({} as never, run);
    await expect(getRun(user, run.id)).rejects.toMatchObject({ code: 'generation.run_not_found' });
  });
  it('lets an admin read any run', async () => {
    const { runs, getRun } = setup();
    const run = deliveredRun({ ownerId: stranger });
    await runs.insert({} as never, run);
    await expect(getRun(admin, run.id)).resolves.toMatchObject({ id: run.id });
  });
  it('refuses a system actor', async () => {
    const { getRun } = setup();
    await expect(
      getRun({ kind: 'system', name: 'cron' }, '0190a000-0000-7000-8000-000000009999' as RunId),
    ).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
});
describe('listRuns', () => {
  it("lists only the owner's runs, newest first", async () => {
    const { runs, listRuns } = setup();
    const first = deliveredRun({ id: '0190a000-0000-7000-8000-0000000000b1' as RunId }, t1);
    const second = deliveredRun({ id: '0190a000-0000-7000-8000-0000000000b2' as RunId }, t2);
    const foreign = deliveredRun({ id: '0190a000-0000-7000-8000-0000000000b3' as RunId, ownerId: stranger }, t3);
    await runs.insert({} as never, first);
    await runs.insert({} as never, second);
    await runs.insert({} as never, foreign);
    const page = await listRuns(user, { limit: 10 });
    expect(page.items.map((view) => view.id)).toEqual([second.id, first.id]);
    expect(page.nextCursor).toBeNull();
  });
  it('filters by surface, subject and status', async () => {
    const { runs, listRuns } = setup();
    const studioRun = deliveredRun({ id: '0190a000-0000-7000-8000-0000000000c1' as RunId, surface: 'studio' }, t1);
    const ugcRun = deliveredRun(
      { id: '0190a000-0000-7000-8000-0000000000c2' as RunId, surface: 'ugc', mode: 'ugc_reaction' },
      t2,
    );
    await runs.insert({} as never, studioRun);
    await runs.insert({} as never, ugcRun);
    await expect(
      listRuns(user, { limit: 10, surface: 'ugc' }).then((page) => page.items.map((v) => v.id)),
    ).resolves.toEqual([ugcRun.id]);
    await expect(
      listRuns(user, { limit: 10, status: 'completed' }).then((page) => page.items.length),
    ).resolves.toBe(2);
    await expect(
      listRuns(user, { limit: 10, subjectPersonaId: persona }).then((page) => page.items.length),
    ).resolves.toBe(2);
  });
  it('pages by (created_at, id), newest first', async () => {
    const { runs, listRuns } = setup();
    const ids = ['b1', 'b2', 'b3'].map((suffix) => `0190a000-0000-7000-8000-0000000000${suffix}` as RunId);
    const times = [t1, t2, t3];
    for (const [index, id] of ids.entries()) {
      await runs.insert({} as never, deliveredRun({ id }, times[index]!));
    }
    const firstPage = await listRuns(user, { limit: 2 });
    expect(firstPage.items.map((v) => v.id)).toEqual([ids[2], ids[1]]);
    expect(firstPage.nextCursor).not.toBeNull();
    const secondPage = await listRuns(user, { limit: 2, cursor: firstPage.nextCursor! });
    expect(secondPage.items.map((v) => v.id)).toEqual([ids[0]]);
    expect(secondPage.nextCursor).toBeNull();
  });
  it('refuses a system actor', async () => {
    const { listRuns } = setup();
    await expect(listRuns({ kind: 'system', name: 'cron' }, { limit: 10 })).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
});
