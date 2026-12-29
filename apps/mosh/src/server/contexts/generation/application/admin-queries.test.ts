import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import type { ProviderCallRecord } from './ports';
import { makeGetRunTrace } from './get-run-trace';
import { makeListQueue } from './list-queue';
import { makeProviderUsage } from './provider-usage';
import { fakeMedia, inMemoryAdminRunQueries, inMemoryRuns } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const other = '22222222-2222-4222-8222-222222222222' as UserId;
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const member: Actor = { kind: 'user', userId: owner, isAdmin: false };
const t1 = new Date('2026-09-16T12:00:00Z');
const t2 = new Date('2026-09-16T12:01:00Z');
function newRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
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
describe('listQueue', () => {
  it('refuses a non-admin actor', async () => {
    const listQueue = makeListQueue({ adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns()) });
    await expect(listQueue(member, { limit: 10 })).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('lists runs across every owner, newest first, filterable by status and user', async () => {
    const runs = inMemoryRuns();
    await runs.insert(
      {} as never,
      GenerationRun.create(newRun({ id: '0190a000-0000-7000-8000-0000000000b1' as RunId }), t1),
    );
    await runs.insert(
      {} as never,
      GenerationRun.create(newRun({ id: '0190a000-0000-7000-8000-0000000000b2' as RunId, ownerId: other }), t2),
    );
    const listQueue = makeListQueue({ adminRunQueries: inMemoryAdminRunQueries(runs) });
    const all = await listQueue(admin, { limit: 10 });
    expect(all.items.map((entry) => entry.id)).toEqual([
      '0190a000-0000-7000-8000-0000000000b2',
      '0190a000-0000-7000-8000-0000000000b1',
    ]);
    const byOwner = await listQueue(admin, { limit: 10, ownerId: owner });
    expect(byOwner.items.map((entry) => entry.id)).toEqual(['0190a000-0000-7000-8000-0000000000b1']);
    const byStatus = await listQueue(admin, { limit: 10, status: 'queued' });
    expect(byStatus.items).toHaveLength(2);
  });
});
describe('getRunTrace', () => {
  it('refuses a non-admin actor', async () => {
    const getRunTrace = makeGetRunTrace({
      adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns()),
      media: fakeMedia(),
    });
    await expect(getRunTrace(member, '0190a000-0000-7000-8000-0000000000a1' as RunId)).rejects.toMatchObject({
      code: 'generation.admin_only',
    });
  });
  it('is not_found for a run that does not exist', async () => {
    const getRunTrace = makeGetRunTrace({
      adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns()),
      media: fakeMedia(),
    });
    await expect(getRunTrace(admin, '0190a000-0000-7000-8000-000000009999' as RunId)).rejects.toMatchObject({
      code: 'generation.run_not_found',
    });
  });
  it('returns the run view with its provider calls, for any owner', async () => {
    const runs = inMemoryRuns();
    const run = GenerationRun.create(newRun({ ownerId: other }), t1);
    await runs.insert({} as never, run);
    const call: ProviderCallRecord = {
      id: 'call-1',
      runId: run.id,
      slotIndex: 0,
      stage: 'render',
      provider: 'poyo',
      status: 'succeeded',
      model: 'poyo-realism',
      taskId: 'task-1',
      attempt: 1,
      isFallback: false,
      errorCode: null,
      request: { prompt: 'a scene' },
      errorDetail: null,
      startedAt: t1,
      finishedAt: t2,
    };
    const getRunTrace = makeGetRunTrace({
      adminRunQueries: inMemoryAdminRunQueries(runs, [call]),
      media: fakeMedia(),
    });
    const trace = await getRunTrace(admin, run.id);
    expect(trace.run.id).toBe(run.id);
    expect(trace.providerCalls).toEqual([call]);
  });
});
describe('providerUsage', () => {
  it('refuses a non-admin actor', async () => {
    const providerUsage = makeProviderUsage({ adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns()) });
    await expect(providerUsage(member, t1)).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('counts provider calls per provider and status, since a time', async () => {
    const calls: ProviderCallRecord[] = [
      {
        id: 'call-1',
        runId: '0190a000-0000-7000-8000-0000000000a1' as RunId,
        slotIndex: 0,
        stage: 'render',
        provider: 'poyo',
        status: 'succeeded',
        model: 'poyo-realism',
        taskId: 't1',
        attempt: 1,
        isFallback: false,
        errorCode: null,
        request: null,
        errorDetail: null,
        startedAt: t1,
        finishedAt: t1,
      },
      {
        id: 'call-2',
        runId: '0190a000-0000-7000-8000-0000000000a1' as RunId,
        slotIndex: 1,
        stage: 'render',
        provider: 'poyo',
        status: 'succeeded',
        model: 'poyo-realism',
        taskId: 't2',
        attempt: 1,
        isFallback: false,
        errorCode: null,
        request: null,
        errorDetail: null,
        startedAt: t2,
        finishedAt: t2,
      },
      {
        id: 'call-3',
        runId: '0190a000-0000-7000-8000-0000000000a1' as RunId,
        slotIndex: 2,
        stage: 'render',
        provider: 'kie',
        status: 'failed',
        model: 'kie-v3',
        taskId: null,
        attempt: 2,
        isFallback: true,
        errorCode: 'provider_error',
        request: null,
        errorDetail: 'rate limited',
        startedAt: new Date('2026-09-16T11:59:00Z'),
        finishedAt: new Date('2026-09-16T11:59:30Z'),
      },
    ];
    const providerUsage = makeProviderUsage({ adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns(), calls) });
    const usage = await providerUsage(admin, t1);
    expect(usage.calls).toEqual(expect.arrayContaining([{ provider: 'poyo', status: 'succeeded', count: 2 }]));
    expect(usage.calls.find((entry) => entry.provider === 'kie')).toBeUndefined();
    expect(usage.fallbacks).toEqual([]);
  });
  it('counts fallback completions per succeeding provider, once per run', async () => {
    const runId = '0190a000-0000-7000-8000-0000000000a1' as RunId;
    const calls: ProviderCallRecord[] = [
      {
        id: 'call-1',
        runId,
        slotIndex: 0,
        stage: 'render',
        provider: 'kie',
        status: 'succeeded',
        model: 'kie-v3',
        taskId: 't1',
        attempt: 2,
        isFallback: true,
        errorCode: null,
        request: null,
        errorDetail: null,
        startedAt: t1,
        finishedAt: t1,
      },
      {
        id: 'call-2',
        runId,
        slotIndex: 1,
        stage: 'render',
        provider: 'kie',
        status: 'succeeded',
        model: 'kie-v3',
        taskId: 't2',
        attempt: 2,
        isFallback: true,
        errorCode: null,
        request: null,
        errorDetail: null,
        startedAt: t2,
        finishedAt: t2,
      },
      {
        id: 'call-3',
        runId,
        slotIndex: 2,
        stage: 'render',
        provider: 'kie',
        status: 'failed',
        model: 'kie-v3',
        taskId: null,
        attempt: 2,
        isFallback: true,
        errorCode: 'provider_error',
        request: null,
        errorDetail: 'boom',
        startedAt: t2,
        finishedAt: t2,
      },
    ];
    const providerUsage = makeProviderUsage({ adminRunQueries: inMemoryAdminRunQueries(inMemoryRuns(), calls) });
    const usage = await providerUsage(admin, t1);
    expect(usage.fallbacks).toEqual([{ provider: 'kie', count: 1 }]);
  });
});
