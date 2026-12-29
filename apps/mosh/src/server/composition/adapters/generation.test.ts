import { describe, expect, it, vi } from 'vitest';
import { GenerationRun, type NewGenerationRun } from '@/server/contexts/generation';
import { AppError } from '@/server/kernel/domain/errors';
import type { AssetId, LedgerEntryId, RunId, UserId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { recordingJobQueue } from '@/server/kernel/testing/fakes';
import {
  makeGenerationAccountsPort,
  makeGenerationCreditsPort,
  makeGenerationEntitlementsPort,
  makeGenerationMediaPort,
  makeGenerationModerationPort,
  makeGenerationPersonasPort,
  makeGenerationRunLifecyclePort,
} from './generation';
const owner = 'owner-1' as UserId;
const runId = 'run-1' as RunId;
const tx = {} as never;
function baseRun(overrides: Partial<NewGenerationRun> = {}) {
  return GenerationRun.create(
    {
      id: runId,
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
        chargedCredits: 115,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: 'entry-1' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
      ...overrides,
    },
    new Date('2026-01-01T00:00:00Z'),
  );
}
describe('makeGenerationCreditsPort', () => {
  it('spends with reason generation_charge and reference type run', async () => {
    const spend = vi.fn().mockResolvedValue({ entryId: 'entry-1', balance: 10 });
    const port = makeGenerationCreditsPort({ spend, refund: vi.fn() });
    const entryId = await port.spendForRun(tx, {
      userId: owner,
      runId,
      credits: 40,
      idempotencyKey: 'run:run-1:charge',
    });
    expect(entryId).toBe('entry-1');
    expect(spend).toHaveBeenCalledWith(
      {
        userId: owner,
        amount: 40,
        reason: 'generation_charge',
        reference: { type: 'run', id: runId },
        idempotencyKey: 'run:run-1:charge',
      },
      tx,
    );
  });
  it('refunds with reason generation_refund and reference type run', async () => {
    const refund = vi.fn().mockResolvedValue({ entryId: 'entry-2', balance: 5 });
    const port = makeGenerationCreditsPort({ spend: vi.fn(), refund });
    await port.refundRun(tx, { userId: owner, runId, credits: 40, idempotencyKey: 'run:run-1:refund' });
    expect(refund).toHaveBeenCalledWith(
      {
        userId: owner,
        amount: 40,
        reason: 'generation_refund',
        reference: { type: 'run', id: runId },
        idempotencyKey: 'run:run-1:refund',
      },
      tx,
    );
  });
});
describe('makeGenerationAccountsPort', () => {
  it('passes every method straight through, unchanged', () => {
    const assertMayGenerate = vi.fn();
    const claimTeaser = vi.fn();
    const releaseTeaser = vi.fn();
    const port = makeGenerationAccountsPort({ assertMayGenerate, claimTeaser, releaseTeaser });
    expect(port.assertMayGenerate).toBe(assertMayGenerate);
    expect(port.claimTeaser).toBe(claimTeaser);
    expect(port.releaseTeaser).toBe(releaseTeaser);
  });
});
describe('makeGenerationEntitlementsPort', () => {
  it('extracts billing entitlements.modes as the ReadonlySet', async () => {
    const modes = new Set(['video'] as const);
    const getEntitlements = vi
      .fn()
      .mockResolvedValue({ hasActiveSubscription: true, planTier: 'atelier', modes, allowances: new Set() });
    const port = makeGenerationEntitlementsPort({
      getEntitlements,
      tryUseAllowance: vi.fn(),
      releaseAllowance: vi.fn(),
    });
    await expect(port.entitlements(owner)).resolves.toBe(modes);
  });
  it('passes tryUseAllowance and releaseAllowance straight through', () => {
    const tryUseAllowance = vi.fn();
    const releaseAllowance = vi.fn();
    const port = makeGenerationEntitlementsPort({ getEntitlements: vi.fn(), tryUseAllowance, releaseAllowance });
    expect(port.tryUseAllowance).toBe(tryUseAllowance);
    expect(port.releaseAllowance).toBe(releaseAllowance);
  });
});
describe('makeGenerationModerationPort', () => {
  it('signs referenced asset ids through media before checking images', async () => {
    const checkImages = vi.fn().mockResolvedValue(undefined);
    const issueProviderReferenceUrls = vi.fn().mockResolvedValue(
      new Map([
        ['asset-1', 'https://signed/asset-1'],
        ['asset-2', 'https://signed/asset-2'],
      ]),
    );
    const port = makeGenerationModerationPort({
      moderation: {
        assertNotBlocked: vi.fn(),
        checkPrompt: vi.fn(),
        checkImages,
        checkOutput: vi.fn(),
        recordProviderRefusal: vi.fn(),
      },
      media: { issueProviderReferenceUrls },
    });
    await port.checkImages({ userId: owner, runId, assetIds: ['asset-1' as AssetId, 'asset-2' as AssetId] });
    expect(issueProviderReferenceUrls).toHaveBeenCalledWith(owner, ['asset-1', 'asset-2']);
    expect(checkImages).toHaveBeenCalledWith({
      userId: owner,
      runId,
      imageUrls: ['https://signed/asset-1', 'https://signed/asset-2'],
    });
  });
  it('never signs or calls moderation for an empty asset list', async () => {
    const checkImages = vi.fn();
    const issueProviderReferenceUrls = vi.fn();
    const port = makeGenerationModerationPort({
      moderation: {
        assertNotBlocked: vi.fn(),
        checkPrompt: vi.fn(),
        checkImages,
        checkOutput: vi.fn(),
        recordProviderRefusal: vi.fn(),
      },
      media: { issueProviderReferenceUrls },
    });
    await port.checkImages({ userId: owner, runId, assetIds: [] });
    expect(issueProviderReferenceUrls).not.toHaveBeenCalled();
    expect(checkImages).not.toHaveBeenCalled();
  });
  it('passes checkPrompt, checkOutput and recordProviderRefusal straight through', async () => {
    const checkPrompt = vi.fn().mockResolvedValue(undefined);
    const checkOutput = vi.fn().mockResolvedValue('allowed');
    const recordProviderRefusal = vi.fn().mockResolvedValue(undefined);
    const port = makeGenerationModerationPort({
      moderation: {
        assertNotBlocked: vi.fn(),
        checkPrompt,
        checkOutput,
        checkImages: vi.fn(),
        recordProviderRefusal,
      },
      media: { issueProviderReferenceUrls: vi.fn() },
    });
    await port.checkPrompt({ userId: owner, runId, texts: ['hello'] });
    expect(checkPrompt).toHaveBeenCalledWith({ userId: owner, runId, texts: ['hello'] });
    const verdict = await port.checkOutput({
      userId: owner,
      runId,
      slotIndex: 0,
      content: { bytes: new Uint8Array(), contentType: 'image/png' },
    });
    expect(verdict).toBe('allowed');
    const refusal = { userId: owner, runId, slotIndex: 1, mode: 'create-image', model: 'nano-banana-2' };
    await port.recordProviderRefusal(refusal);
    expect(recordProviderRefusal).toHaveBeenCalledWith(refusal);
  });
});
describe('makeGenerationRunLifecyclePort', () => {
  it('enqueues workflows.on-generation-run-finished only for a run with a workflow lineage', async () => {
    const queue = recordingJobQueue();
    const notifyRunFinished = vi.fn().mockResolvedValue(undefined);
    const port = makeGenerationRunLifecyclePort({ queue, notifyRunFinished });
    const withoutLineage = baseRun();
    withoutLineage.start(new Date());
    withoutLineage.applyPlans([{ title: null, plan: null }], 'fail_run', new Date());
    withoutLineage.beginSlotRender(0, new Date());
    withoutLineage.deliverSlot(0, 'asset-1' as AssetId, new Date());
    withoutLineage.finalize(new Date());
    await port.runEnded(tx, withoutLineage.toState());
    expect(queue.jobs).toEqual([]);
    const withLineage = baseRun({
      lineage: {
        parentRunId: null,
        parentSlotIndex: null,
        workflowRunId: 'workflow-run-1' as WorkflowRunId,
        workflowNodeId: 'node-1',
      },
    });
    withLineage.start(new Date());
    withLineage.applyPlans([{ title: null, plan: null }], 'fail_run', new Date());
    withLineage.beginSlotRender(0, new Date());
    withLineage.deliverSlot(0, 'asset-1' as AssetId, new Date());
    withLineage.finalize(new Date());
    await port.runEnded(tx, withLineage.toState());
    expect(queue.jobs).toEqual([
      {
        task: 'workflows.on-generation-run-finished',
        payload: { runId },
        options: { jobKey: `workflow:generation-run:${runId}:finished`, maxAttempts: 5 },
      },
    ]);
  });
  it('notifies the owner for a completed run but not for a cancelled one', async () => {
    const notifyRunFinished = vi.fn().mockResolvedValue(undefined);
    const port = makeGenerationRunLifecyclePort({ queue: recordingJobQueue(), notifyRunFinished });
    const completed = baseRun();
    completed.start(new Date());
    completed.applyPlans([{ title: null, plan: null }], 'fail_run', new Date());
    completed.beginSlotRender(0, new Date());
    completed.deliverSlot(0, 'asset-1' as AssetId, new Date());
    completed.finalize(new Date());
    await port.runEnded(tx, completed.toState());
    expect(notifyRunFinished).toHaveBeenCalledWith(
      { userId: owner, runId, outcome: 'completed', firstAssetId: 'asset-1' },
      tx,
    );
    notifyRunFinished.mockClear();
    const cancelled = baseRun();
    cancelled.cancel('owner', new Date());
    await port.runEnded(tx, cancelled.toState());
    expect(notifyRunFinished).not.toHaveBeenCalled();
  });
});
describe('makeGenerationMediaPort and makeGenerationPersonasPort', () => {
  it('maps the read/write ports straight through', () => {
    const issueProviderReferenceUrls = vi.fn();
    const listDeliveryUrls = vi.fn();
    const storeGeneratedOutput = vi.fn();
    const media = makeGenerationMediaPort({
      issueProviderReferenceUrls,
      listDeliveryUrls,
      storeGeneratedOutput,
      storeDerivedOutput: vi.fn(),
      listDerivedAssets: vi.fn(),
      readAssetContent: vi.fn(),
      archiveAssets: vi.fn(),
      uploadAsset: vi.fn(),
    });
    expect(media.signForProvider).toBe(issueProviderReferenceUrls);
    expect(media.deliveryUrls).toBe(listDeliveryUrls);
    expect(media.storeGeneratedOutput).toBe(storeGeneratedOutput);
    const resolveIdentityReferences = vi.fn();
    const personas = makeGenerationPersonasPort({ resolveIdentityReferences });
    expect(personas.identityReferences).toBe(resolveIdentityReferences);
  });
  it('archiveAssets builds a plain user actor for the owner and forwards the transaction', async () => {
    const archiveAssets = vi.fn().mockResolvedValue(undefined);
    const media = makeGenerationMediaPort({
      issueProviderReferenceUrls: vi.fn(),
      listDeliveryUrls: vi.fn(),
      storeGeneratedOutput: vi.fn(),
      storeDerivedOutput: vi.fn(),
      listDerivedAssets: vi.fn(),
      readAssetContent: vi.fn(),
      archiveAssets,
      uploadAsset: vi.fn(),
    });
    await media.archiveAssets(tx, owner, ['asset-1' as AssetId]);
    expect(archiveAssets).toHaveBeenCalledWith(
      { kind: 'user', userId: owner, isAdmin: false },
      owner,
      ['asset-1'],
      tx,
    );
  });
  it("derivedOutputs lists the run's slot-less assets for their owner, keeping each one's parent", async () => {
    const listDerivedAssets = vi.fn().mockResolvedValue([
      { id: 'asset-1' as AssetId, derivedFromAssetId: 'asset-9' as AssetId },
      { id: 'asset-2' as AssetId, derivedFromAssetId: null },
    ]);
    const media = makeGenerationMediaPort({
      issueProviderReferenceUrls: vi.fn(),
      listDeliveryUrls: vi.fn(),
      storeGeneratedOutput: vi.fn(),
      storeDerivedOutput: vi.fn(),
      listDerivedAssets,
      readAssetContent: vi.fn(),
      archiveAssets: vi.fn(),
      uploadAsset: vi.fn(),
    });
    const ids = await media.derivedOutputs(owner, 'run-1' as never);
    expect(ids).toEqual([
      { assetId: 'asset-1', derivedFromAssetId: 'asset-9' },
      { assetId: 'asset-2', derivedFromAssetId: null },
    ]);
    expect(listDerivedAssets).toHaveBeenCalledWith(
      { kind: 'user', userId: owner, isAdmin: false },
      owner,
      'run-1',
    );
  });
  it('outputBytes reads the asset for its owner and maps a missing asset to null', async () => {
    const readAssetContent = vi.fn().mockResolvedValue({ bytes: new Uint8Array([1]), contentType: 'image/jpeg' });
    const media = makeGenerationMediaPort({
      issueProviderReferenceUrls: vi.fn(),
      listDeliveryUrls: vi.fn(),
      storeGeneratedOutput: vi.fn(),
      storeDerivedOutput: vi.fn(),
      listDerivedAssets: vi.fn(),
      readAssetContent,
      archiveAssets: vi.fn(),
      uploadAsset: vi.fn(),
    });
    await expect(media.outputBytes(owner, 'asset-1' as AssetId)).resolves.toEqual({
      bytes: new Uint8Array([1]),
      contentType: 'image/jpeg',
    });
    expect(readAssetContent).toHaveBeenCalledWith({ kind: 'user', userId: owner, isAdmin: false }, 'asset-1');
    readAssetContent.mockRejectedValue(new AppError('not_found', 'media.asset_not_found', 'gone'));
    await expect(media.outputBytes(owner, 'asset-1' as AssetId)).resolves.toBeNull();
    readAssetContent.mockRejectedValue(new AppError('internal', 'media.blob_unavailable', 'r2 down'));
    await expect(media.outputBytes(owner, 'asset-1' as AssetId)).rejects.toMatchObject({
      code: 'media.blob_unavailable',
    });
  });
  it('uploadInspirationImage stores the bytes with purpose inspiration and returns the asset id', async () => {
    const uploadAsset = vi.fn().mockResolvedValue({ id: 'asset-9' as AssetId });
    const media = makeGenerationMediaPort({
      issueProviderReferenceUrls: vi.fn(),
      listDeliveryUrls: vi.fn(),
      storeGeneratedOutput: vi.fn(),
      storeDerivedOutput: vi.fn(),
      listDerivedAssets: vi.fn(),
      readAssetContent: vi.fn(),
      archiveAssets: vi.fn(),
      uploadAsset,
    });
    const assetId = await media.uploadInspirationImage(owner, {
      bytes: new Uint8Array([1]),
      contentType: 'image/jpeg',
    });
    expect(assetId).toBe('asset-9');
    expect(uploadAsset).toHaveBeenCalledWith(
      { kind: 'user', userId: owner, isAdmin: false },
      { purpose: 'inspiration', bytes: new Uint8Array([1]), contentType: 'image/jpeg', originalFileName: null },
    );
  });
});
