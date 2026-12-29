import { describe, expect, it } from 'vitest';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { GenerationRun, type NewGenerationRun } from './generation-run';
const t0 = new Date('2026-09-16T12:00:00Z');
const t1 = new Date('2026-09-16T12:00:10Z');
const t2 = new Date('2026-09-16T12:00:20Z');
const asset = (n: number) => `0190a000-0000-7000-8000-00000000000${n}` as AssetId;
const chargeEntry = '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId;
const refundEntry = '0190a000-0000-7000-8000-0000000000f1' as LedgerEntryId;
function newRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
  return {
    id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
    ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
    mode: 'ugc_reaction',
    modeVersion: 1,
    surface: 'ugc',
    subjectPersonaId: '0190a000-0000-7000-8000-0000000000b1' as PersonaId,
    origin: 'web',
    clientRequestId: 'req-1',
    input: { outputs: 3 },
    renderModel: 'gpt-image-2',
    requestedOutputs: 3,
    pricing: {
      chargedCredits: 70,
      planningFeeCredits: 10,
      perOutputCredits: 20,
      chargeEntryId: chargeEntry,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
function runningRun(overrides: Partial<NewGenerationRun> = {}): GenerationRun {
  const run = GenerationRun.create(newRun(overrides), t0);
  run.start(t0);
  run.applyPlans(
    run.slots.map((slot) => ({ title: `Scene ${slot.index}`, plan: { prompt: `p${slot.index}` } })),
    'skip_and_refund',
    t1,
  );
  return run;
}
function deliver(run: GenerationRun, index: number): void {
  run.beginSlotRender(index, t1);
  run.deliverSlot(index, asset(index), t2);
}
describe('GenerationRun.create', () => {
  it('starts queued with one pending slot per requested output', () => {
    const run = GenerationRun.create(newRun(), t0);
    expect(run.status).toBe('queued');
    expect(run.slots.map((slot) => [slot.index, slot.status])).toEqual([
      [0, 'pending'],
      [1, 'pending'],
      [2, 'pending'],
    ]);
    expect(run.toState()).toMatchObject({ createdAt: t0, startedAt: null, stage: null, failure: null });
  });
  it('refuses a run without outputs', () => {
    expect(() => GenerationRun.create(newRun({ requestedOutputs: 0 }), t0)).toThrow(
      expect.objectContaining({ code: 'generation.invalid_run' }),
    );
  });
  it('charges either nothing or exactly planning fee plus per-output credits', () => {
    const pricing = newRun().pricing;
    expect(() => GenerationRun.create(newRun({ pricing: { ...pricing, chargedCredits: 69 } }), t0)).toThrow();
    expect(() =>
      GenerationRun.create(newRun({ pricing: { ...pricing, chargedCredits: 0, chargeEntryId: null } }), t0),
    ).not.toThrow();
  });
  it('keeps teaser and allowance runs free', () => {
    const pricing = newRun().pricing;
    expect(() => GenerationRun.create(newRun({ pricing: { ...pricing, teaser: true } }), t0)).toThrow();
    expect(() =>
      GenerationRun.create(newRun({ pricing: { ...pricing, allowance: 'maison_regen' } }), t0),
    ).toThrow();
    expect(() =>
      GenerationRun.create(
        newRun({ pricing: { ...pricing, chargedCredits: 0, chargeEntryId: null, teaser: true } }),
        t0,
      ),
    ).not.toThrow();
  });
  it('ties the ledger entry to the charge', () => {
    const pricing = newRun().pricing;
    expect(() => GenerationRun.create(newRun({ pricing: { ...pricing, chargeEntryId: null } }), t0)).toThrow();
    expect(() => GenerationRun.create(newRun({ pricing: { ...pricing, chargedCredits: 0 } }), t0)).toThrow();
  });
  it('requires complete lineage', () => {
    const lineage = newRun().lineage;
    expect(() =>
      GenerationRun.create(newRun({ lineage: { ...lineage, parentRunId: 'x' as RunId } }), t0),
    ).toThrow();
    expect(() =>
      GenerationRun.create(newRun({ lineage: { ...lineage, workflowNodeId: 'node-1' } }), t0),
    ).toThrow();
  });
  it('stores a reused plan on each pending slot, for regeneration', () => {
    const run = GenerationRun.create(
      newRun({
        requestedOutputs: 1,
        pricing: { ...newRun().pricing, chargedCredits: 20, planningFeeCredits: 0, perOutputCredits: 20 },
        plans: [{ title: 'Scene 0', plan: { prompt: 'p0' } }],
      }),
      t0,
    );
    expect(run.slots).toEqual([
      expect.objectContaining({ index: 0, status: 'pending', title: 'Scene 0', plan: { prompt: 'p0' } }),
    ]);
  });
  it('refuses a plan count that does not match the requested outputs', () => {
    expect(() =>
      GenerationRun.create(
        newRun({ requestedOutputs: 3, plans: [{ title: 'Scene 0', plan: { prompt: 'p0' } }] }),
        t0,
      ),
    ).toThrow(expect.objectContaining({ code: 'generation.invalid_run' }));
  });
});
describe('GenerationRun lifecycle', () => {
  it('plans, renders and completes', () => {
    const run = GenerationRun.create(newRun(), t0);
    run.start(t0);
    expect(run.toState()).toMatchObject({ status: 'running', stage: 'planning', startedAt: t0 });
    const toRender = run.applyPlans(
      [
        { title: 'A', plan: { prompt: 'a' } },
        { title: 'B', plan: { prompt: 'b' } },
        { title: 'C', plan: { prompt: 'c' } },
      ],
      'skip_and_refund',
      t1,
    );
    expect(toRender).toEqual([0, 1, 2]);
    expect(run.stage).toBe('rendering');
    deliver(run, 0);
    deliver(run, 1);
    expect(run.stage).toBe('rendering');
    deliver(run, 2);
    expect(run.stage).toBe('finalizing');
    run.finalize(t2);
    expect(run.toState()).toMatchObject({ status: 'completed', stage: null, finishedAt: t2, failure: null });
    expect(run.deliveredCount).toBe(3);
    expect(run.refundDue()).toBe(0);
  });
  it('skips slots the planner could not fill when the mode allows it', () => {
    const run = GenerationRun.create(newRun(), t0);
    run.start(t0);
    expect(run.applyPlans([{ title: 'A', plan: null }], 'skip_and_refund', t1)).toEqual([0]);
    expect(run.slots.map((slot) => slot.status)).toEqual(['pending', 'skipped', 'skipped']);
  });
  it('fails the run on a shortfall when the mode requires every plan', () => {
    const run = GenerationRun.create(newRun(), t0);
    run.start(t0);
    expect(run.applyPlans([{ title: 'A', plan: null }], 'fail_run', t1)).toEqual([]);
    expect(run.toState()).toMatchObject({ status: 'failed', failure: { code: 'planning_failed' } });
    expect(run.slots.every((slot) => slot.status === 'failed')).toBe(true);
    expect(run.refundDue()).toBe(70);
  });
  it('fails the run when the planner returns nothing', () => {
    const run = GenerationRun.create(newRun(), t0);
    run.start(t0);
    run.applyPlans([], 'skip_and_refund', t1);
    expect(run.status).toBe('failed');
  });
  it('refuses a planner result with more plans than slots', () => {
    const run = GenerationRun.create(
      newRun({ requestedOutputs: 1, pricing: { ...newRun().pricing, chargedCredits: 30 } }),
      t0,
    );
    run.start(t0);
    expect(() =>
      run.applyPlans(
        [
          { title: null, plan: null },
          { title: null, plan: null },
        ],
        'skip_and_refund',
        t1,
      ),
    ).toThrow(expect.objectContaining({ code: 'generation.corrupt_run' }));
  });
  it('refuses to render before planning finished', () => {
    const run = GenerationRun.create(newRun(), t0);
    expect(() => run.beginSlotRender(0, t1)).toThrow(
      expect.objectContaining({ code: 'generation.illegal_run_transition' }),
    );
    run.start(t0);
    expect(() => run.beginSlotRender(0, t1)).toThrow(
      expect.objectContaining({ code: 'generation.illegal_run_transition' }),
    );
  });
  it('refuses to finalize while a slot is unfinished', () => {
    const run = runningRun();
    deliver(run, 0);
    expect(() => run.finalize(t2)).toThrow();
  });
  it('fails when every slot ended without an output, with their shared reason', () => {
    const run = runningRun();
    for (const index of [0, 1, 2]) {
      run.beginSlotRender(index, t1);
      run.blockSlot(index, t2);
    }
    run.finalize(t2);
    expect(run.toState()).toMatchObject({ status: 'failed', failure: { code: 'moderation_blocked' } });
  });
  it('reports a provider error when undelivered slots failed for different reasons', () => {
    const run = runningRun();
    run.beginSlotRender(0, t1);
    run.blockSlot(0, t2);
    run.beginSlotRender(1, t1);
    run.failSlot(1, 'timeout', t2);
    run.beginSlotRender(2, t1);
    run.failSlot(2, 'timeout', t2);
    run.finalize(t2);
    expect(run.toState().failure?.code).toBe('provider_error');
  });
});
describe('GenerationRun cancellation', () => {
  it('cancels a queued run and every slot', () => {
    const run = GenerationRun.create(newRun(), t0);
    run.cancel('owner', t1);
    expect(run.toState()).toMatchObject({ status: 'cancelled', cancelledAt: t1, finishedAt: t1, failure: null });
    expect(run.slots.every((slot) => slot.status === 'cancelled')).toBe(true);
    expect(run.refundDue()).toBe(70);
  });
  it('keeps delivered slots and refunds the rest per output', () => {
    const run = runningRun();
    deliver(run, 0);
    run.beginSlotRender(1, t1);
    run.cancel('owner', t2);
    expect(run.slots.map((slot) => slot.status)).toEqual(['delivered', 'cancelled', 'cancelled']);
    expect(run.refundDue()).toBe(40);
  });
  it('marks an admin cancellation', () => {
    const run = runningRun();
    run.cancel('admin', t2);
    expect(run.toState().failure).toMatchObject({ code: 'cancelled_by_admin' });
  });
  it('wins against a late worker write', () => {
    const run = runningRun();
    run.beginSlotRender(0, t1);
    run.cancel('owner', t2);
    expect(() => run.deliverSlot(0, asset(0), t2)).toThrow(expect.objectContaining({ kind: 'conflict' }));
    expect(() => run.finalize(t2)).toThrow();
    expect(() => run.cancel('owner', t2)).toThrow();
  });
});
describe('GenerationRun refunds', () => {
  it('refunds the whole charge, planning fee included, when nothing was delivered', () => {
    const run = runningRun();
    run.fail('provider_error', t2);
    expect(run.refundDue()).toBe(70);
  });
  it('keeps the planning fee once something was delivered', () => {
    const run = runningRun();
    deliver(run, 0);
    run.beginSlotRender(1, t1);
    run.failSlot(1, 'provider_error', t2);
    run.beginSlotRender(2, t1);
    run.failSlot(2, 'provider_error', t2);
    run.finalize(t2);
    expect(run.status).toBe('completed');
    expect(run.refundDue()).toBe(40);
  });
  it('refunds nothing for a free run', () => {
    const run = runningRun({
      pricing: { ...newRun().pricing, chargedCredits: 0, chargeEntryId: null, teaser: true },
    });
    run.fail('internal', t2);
    expect(run.refundDue()).toBe(0);
  });
  it('computes a refund only once the run has ended', () => {
    expect(() => runningRun().refundDue()).toThrow();
  });
  it('records one refund, idempotently', () => {
    const run = runningRun();
    run.fail('internal', t2);
    run.recordRefund(refundEntry);
    run.recordRefund(refundEntry);
    expect(run.pricing).toMatchObject({ refundEntryId: refundEntry, refundedCredits: 70 });
    expect(() => run.recordRefund('0190a000-0000-7000-8000-0000000000f2' as LedgerEntryId)).toThrow();
  });
});
describe('GenerationRun.rehydrate', () => {
  it('round-trips stored state', () => {
    const run = runningRun();
    deliver(run, 0);
    const copy = GenerationRun.rehydrate(run.toState());
    expect(copy.toState()).toEqual(run.toState());
  });
  it('refuses state that breaks the invariants', () => {
    const state = runningRun().toState();
    const corrupt = [
      { ...state, slots: [] },
      { ...state, slots: [state.slots[1]!, state.slots[0]!, state.slots[2]!] },
      { ...state, status: 'completed' as const },
      {
        ...state,
        status: 'queued' as const,
        slots: state.slots.map((slot) => ({ ...slot, status: 'rendering' as const })),
      },
      { ...state, slots: state.slots.map((slot) => ({ ...slot, status: 'delivered' as const })) },
    ];
    for (const candidate of corrupt) {
      expect(() => GenerationRun.rehydrate(candidate)).toThrow(
        expect.objectContaining({ code: 'generation.corrupt_run' }),
      );
    }
  });
  it('accepts migrated history with lost slots', () => {
    const state = runningRun().toState();
    const history = {
      ...state,
      status: 'failed' as const,
      stage: null,
      slots: state.slots.map((slot) => ({ ...slot, status: 'lost' as const })),
    };
    expect(() => GenerationRun.rehydrate(history)).not.toThrow();
  });
});
