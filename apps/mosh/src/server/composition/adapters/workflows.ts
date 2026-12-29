import type { makeCancelRun, makeGetRun, makeQuoteRun, makeStartRun } from '@/server/contexts/generation';
import type { makeFindUsableAssets } from '@/server/contexts/media';
import type { GenerationPort, MediaPort } from '@/server/contexts/workflows';
export type WorkflowsGenerationAdapterDeps = {
  readonly quoteRun: ReturnType<typeof makeQuoteRun>;
  readonly startRun: ReturnType<typeof makeStartRun>;
  readonly getRun: ReturnType<typeof makeGetRun>;
  readonly cancelRun: ReturnType<typeof makeCancelRun>;
};
export function makeWorkflowsGenerationPort(deps: WorkflowsGenerationAdapterDeps): GenerationPort {
  return {
    async quote(actor, request) {
      const result = await deps.quoteRun(actor, {
        surface: 'workflow',
        mode: request.mode,
        ...(request.model ? { model: request.model } : {}),
        subjectPersonaId: request.subjectPersonaId,
        outputs: request.outputs,
        input: request.input,
      });
      return { credits: result.chargedCredits };
    },
    async start(actor, request) {
      const result = await deps.startRun({
        actor,
        mode: request.mode,
        ...(request.model ? { model: request.model } : {}),
        surface: 'workflow',
        subjectPersonaId: request.subjectPersonaId,
        outputs: request.outputs,
        input: request.input,
        clientRequestId: request.clientRequestId,
        origin: 'workflow',
        workflow: { workflowRunId: request.workflowRunId, workflowNodeId: request.workflowNodeId },
      });
      return { runId: result.runId };
    },
    async getRun(actor, runId) {
      const run = await deps.getRun(actor, runId);
      const deliveredAssetIds =
        run.status === 'completed'
          ? run.slots.filter((slot) => slot.assetId !== null).map((slot) => slot.assetId!)
          : [];
      return { status: run.status, deliveredAssetIds };
    },
    async cancel(actor, runId) {
      await deps.cancelRun(actor, runId);
    },
  };
}
export type WorkflowsMediaAdapterDeps = {
  readonly findUsableAssets: ReturnType<typeof makeFindUsableAssets>;
};
export function makeWorkflowsMediaPort(deps: WorkflowsMediaAdapterDeps): MediaPort {
  return {
    async findUsableAssets(ownerId, assetIds) {
      const usable = await deps.findUsableAssets(ownerId, assetIds);
      return usable.flatMap((asset) =>
        asset.mediaType === 'json' ? [] : [{ id: asset.id, mediaType: asset.mediaType }],
      );
    },
  };
}
