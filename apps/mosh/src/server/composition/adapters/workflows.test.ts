import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, RunId, UserId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { makeWorkflowsGenerationPort, makeWorkflowsMediaPort } from './workflows';
const actor: Actor = { kind: 'user', userId: 'owner-1' as UserId, isAdmin: false };
const runId = 'run-1' as RunId;
describe('makeWorkflowsGenerationPort', () => {
  it('quote maps chargedCredits onto credits', async () => {
    const quoteRun = vi.fn().mockResolvedValue({
      chargedCredits: 190,
      planningFeeCredits: 40,
      perOutputCredits: 75,
      outputs: 2,
      model: 'nano-banana-2',
    });
    const port = makeWorkflowsGenerationPort({ quoteRun, startRun: vi.fn(), getRun: vi.fn(), cancelRun: vi.fn() });
    const result = await port.quote(actor, {
      mode: 'posts',
      model: 'nano-banana-3',
      subjectPersonaId: null,
      outputs: 2,
      input: {},
    });
    expect(result).toEqual({ credits: 190 });
    expect(quoteRun).toHaveBeenCalledWith(actor, {
      surface: 'workflow',
      mode: 'posts',
      model: 'nano-banana-3',
      subjectPersonaId: null,
      outputs: 2,
      input: {},
    });
  });
  it('start carries the actor, workflow surface/origin and the node lineage in one command', async () => {
    const startRun = vi.fn().mockResolvedValue({ runId, status: 'queued', chargedCredits: 190, created: true });
    const port = makeWorkflowsGenerationPort({ quoteRun: vi.fn(), startRun, getRun: vi.fn(), cancelRun: vi.fn() });
    const result = await port.start(actor, {
      mode: 'posts',
      model: 'nano-banana-3',
      subjectPersonaId: 'persona-1' as PersonaId,
      outputs: 2,
      input: { prompt: 'x' },
      clientRequestId: 'workflow:wf-run-1:node:node-1',
      workflowRunId: 'wf-run-1' as WorkflowRunId,
      workflowNodeId: 'node-1',
    });
    expect(result).toEqual({ runId });
    expect(startRun).toHaveBeenCalledWith({
      actor,
      mode: 'posts',
      model: 'nano-banana-3',
      surface: 'workflow',
      subjectPersonaId: 'persona-1',
      outputs: 2,
      input: { prompt: 'x' },
      clientRequestId: 'workflow:wf-run-1:node:node-1',
      origin: 'workflow',
      workflow: { workflowRunId: 'wf-run-1', workflowNodeId: 'node-1' },
    });
  });
  it('getRun only populates deliveredAssetIds for a completed run', async () => {
    const port = makeWorkflowsGenerationPort({
      quoteRun: vi.fn(),
      startRun: vi.fn(),
      getRun: vi.fn().mockResolvedValue({
        status: 'completed',
        slots: [
          { assetId: 'asset-1' as AssetId, status: 'delivered' },
          { assetId: null, status: 'skipped' },
        ],
      }),
      cancelRun: vi.fn(),
    });
    await expect(port.getRun(actor, runId)).resolves.toEqual({
      status: 'completed',
      deliveredAssetIds: ['asset-1'],
    });
  });
  it('getRun returns no delivered assets for a run that is not completed', async () => {
    const port = makeWorkflowsGenerationPort({
      quoteRun: vi.fn(),
      startRun: vi.fn(),
      getRun: vi
        .fn()
        .mockResolvedValue({ status: 'running', slots: [{ assetId: 'asset-1' as AssetId, status: 'delivered' }] }),
      cancelRun: vi.fn(),
    });
    await expect(port.getRun(actor, runId)).resolves.toEqual({ status: 'running', deliveredAssetIds: [] });
  });
  it('cancel calls cancelRun and discards its result', async () => {
    const cancelRun = vi.fn().mockResolvedValue({ id: runId, status: 'cancelled' });
    const port = makeWorkflowsGenerationPort({ quoteRun: vi.fn(), startRun: vi.fn(), getRun: vi.fn(), cancelRun });
    await expect(port.cancel(actor, runId)).resolves.toBeUndefined();
    expect(cancelRun).toHaveBeenCalledWith(actor, runId);
  });
});
describe('makeWorkflowsMediaPort', () => {
  it('drops purpose, keeping only id and mediaType', async () => {
    const findUsableAssets = vi
      .fn()
      .mockResolvedValue([{ id: 'asset-1' as AssetId, mediaType: 'image', purpose: 'reference' }]);
    const port = makeWorkflowsMediaPort({ findUsableAssets });
    await expect(port.findUsableAssets('owner-1' as UserId, ['asset-1' as AssetId])).resolves.toEqual([
      { id: 'asset-1', mediaType: 'image' },
    ]);
  });
});
