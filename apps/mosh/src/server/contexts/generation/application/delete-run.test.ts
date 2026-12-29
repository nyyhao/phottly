import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeDeleteRun } from './delete-run';
import { fakeMedia, inMemoryRuns } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const t0 = new Date('2026-09-16T12:00:00Z');
const t1 = new Date('2026-09-16T12:05:00Z');
function baseRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
  return {
    id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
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
      chargedCredits: 150,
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
function deliveredRun(overrides: Partial<NewGenerationRun> = {}): GenerationRun {
  const run = GenerationRun.create(baseRun(overrides), t0);
  run.start(t0);
  run.applyPlans(
    [
      { title: 'A', plan: { prompt: 'a' } },
      { title: 'B', plan: { prompt: 'b' } },
    ],
    'skip_and_refund',
    t0,
  );
  run.beginSlotRender(0, t0);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f1' as AssetId, t0);
  run.beginSlotRender(1, t0);
  run.deliverSlot(1, '0190a000-0000-7000-8000-0000000000f2' as AssetId, t0);
  run.finalize(t0);
  return run;
}
function setup() {
  const runs = inMemoryRuns();
  const media = fakeMedia();
  const deleteRun = makeDeleteRun({ uow: immediateUnitOfWork(), runs, media, clock: fixedClock(t1) });
  return { runs, media, deleteRun };
}
describe('deleteRun', () => {
  it('marks a completed run deleted and archives its delivered assets', async () => {
    const { runs, media, deleteRun } = setup();
    const run = deliveredRun();
    await runs.insert({} as never, run);
    await deleteRun(user, run.id);
    const stored = runs.all().find((candidate) => candidate.id === run.id)!;
    expect(stored.toState().deletedAt).toEqual(t1);
    expect(media.archived).toEqual([
      {
        ownerId: owner,
        assetIds: ['0190a000-0000-7000-8000-0000000000f1', '0190a000-0000-7000-8000-0000000000f2'],
      },
    ]);
  });
  it('archives nothing for a run that delivered nothing', async () => {
    const { runs, media, deleteRun } = setup();
    const run = GenerationRun.create(
      baseRun({
        requestedOutputs: 1,
        pricing: { ...baseRun().pricing, chargedCredits: 75, perOutputCredits: 75 },
      }),
      t0,
    );
    run.start(t0);
    run.applyPlans([{ title: 'A', plan: { prompt: 'a' } }], 'skip_and_refund', t0);
    run.beginSlotRender(0, t0);
    run.failSlot(0, 'provider_error', t0);
    run.finalize(t0);
    await runs.insert({} as never, run);
    await deleteRun(user, run.id);
    expect(media.archived).toEqual([]);
  });
  it('is idempotent: deleting an already-deleted run succeeds without archiving again', async () => {
    const { runs, media, deleteRun } = setup();
    const run = deliveredRun();
    await runs.insert({} as never, run);
    await deleteRun(user, run.id);
    await deleteRun(user, run.id);
    expect(media.archived).toHaveLength(1);
  });
  it('refuses to delete a run that is still running', async () => {
    const { runs, deleteRun } = setup();
    const run = GenerationRun.create(baseRun(), t0);
    run.start(t0);
    await runs.insert({} as never, run);
    await expect(deleteRun(user, run.id)).rejects.toMatchObject({ code: 'generation.run_not_finished' });
  });
  it("is not_found for another owner's run", async () => {
    const { runs, deleteRun } = setup();
    const run = deliveredRun({ ownerId: stranger });
    await runs.insert({} as never, run);
    await expect(deleteRun(user, run.id)).rejects.toMatchObject({ code: 'generation.run_not_found' });
  });
  it('is not_found for a run that does not exist', async () => {
    const { deleteRun } = setup();
    await expect(deleteRun(user, '0190a000-0000-7000-8000-000000009999' as RunId)).rejects.toMatchObject({
      code: 'generation.run_not_found',
    });
  });
  it("lets an admin delete another owner's finished run", async () => {
    const { runs, media, deleteRun } = setup();
    const run = deliveredRun({ ownerId: stranger });
    await runs.insert({} as never, run);
    await deleteRun(admin, run.id);
    expect(media.archived).toEqual([expect.objectContaining({ ownerId: stranger })]);
  });
  it('refuses a system actor', async () => {
    const { deleteRun } = setup();
    await expect(
      deleteRun({ kind: 'system', name: 'cron' }, '0190a000-0000-7000-8000-000000009999' as RunId),
    ).rejects.toMatchObject({ code: 'generation.actor_not_user' });
  });
  it('leaves the ledger and workflow lineage untouched', async () => {
    const { runs, deleteRun } = setup();
    const run = deliveredRun();
    await runs.insert({} as never, run);
    await deleteRun(user, run.id);
    const stored = runs
      .all()
      .find((candidate) => candidate.id === run.id)!
      .toState();
    expect(stored.pricing.refundEntryId).toBeNull();
    expect(stored.pricing.refundedCredits).toBe(0);
    expect(stored.lineage).toEqual({
      parentRunId: null,
      parentSlotIndex: null,
      workflowRunId: null,
      workflowNodeId: null,
    });
  });
});
