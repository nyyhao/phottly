import type { Clock, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import { isRetryable } from '@/server/kernel/domain/errors';
import { isTerminalSlot } from '../domain/run/run-slot';
import type { GenerationRun } from '../domain/run/generation-run';
import type { OutputKind } from '../domain/modes/mode-definition';
import type { FailureCode } from '../domain/vocabulary';
import { enqueueRenders } from './execute-run';
import type {
  MediaPort,
  ModeAdapters,
  ModerationPort,
  ProviderCallsPort,
  RenderResult,
  RunRepository,
} from './ports';
import { executableDefinition } from './run-definition';
import { signRunReferences, type ReferenceSigningDeps } from './run-references';
import { GENERATION_TASKS } from './tasks';
export type RenderSlotDeps = ReferenceSigningDeps & {
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly adapters: ModeAdapters;
  readonly providerCalls: ProviderCallsPort;
  readonly moderation: ModerationPort;
  readonly media: MediaPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
};
export type RenderSlotOutcome = 'done' | 'deferred';
type SlotOutcome =
  | {
      kind: 'delivered';
      assetId: AssetId;
    }
  | {
      kind: 'blocked';
    }
  | {
      kind: 'failed';
      failureCode: FailureCode;
    };
export const makeRenderSlot =
  (deps: RenderSlotDeps) =>
  async ({ runId, slotIndex }: { runId: RunId; slotIndex: number }): Promise<RenderSlotOutcome> => {
    const state = await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || run.isFinished || isTerminalSlot(run.slot(slotIndex))) return null;
      run.beginSlotRender(slotIndex, deps.clock.now());
      await deps.runs.save(tx, run);
      return run.toState();
    });
    if (!state) return 'done';
    const definition = executableDefinition(state);
    const model = state.renderModel;
    if (model === null) {
      await recordOutcome(deps, runId, slotIndex, { kind: 'failed', failureCode: 'internal' });
      return 'done';
    }
    const call = await deps.providerCalls.openRenderCall({ runId, slotIndex, model });
    if (!call) return 'deferred';
    let result: RenderResult;
    try {
      const anchorAssetId =
        definition.rendering.anchorFirst && slotIndex > 0 ? (state.slots[0]?.assetId ?? null) : null;
      const references = await signRunReferences(deps, state, definition, anchorAssetId);
      result = await deps.adapters.renderer(definition.key).render({
        run: state,
        slot: state.slots[slotIndex]!,
        model,
        references,
        resume: call.submitted,
        onSubmitted: (task) => deps.providerCalls.recordSubmitted(call.callId, task),
      });
    } catch (error) {
      if (isRetryable(error)) throw error;
      result = { kind: 'failed', failureCode: 'provider_error' };
    }
    if (result.kind === 'refused') {
      await deps.moderation.recordProviderRefusal({
        userId: state.ownerId,
        runId,
        slotIndex,
        mode: definition.key,
        model,
      });
    }
    const outcome = await storeResult(
      deps,
      state.ownerId,
      runId,
      slotIndex,
      definition.outputKind,
      definition.moderation.outputs,
      result,
    );
    await deps.providerCalls.closeRenderCall(
      call.callId,
      outcome.kind === 'failed' ? 'failed' : 'succeeded',
      outcome.kind === 'failed' ? outcome.failureCode : undefined,
    );
    await recordOutcome(deps, runId, slotIndex, outcome);
    return 'done';
  };
async function storeResult(
  deps: RenderSlotDeps,
  ownerId: GenerationRun['ownerId'],
  runId: RunId,
  slotIndex: number,
  outputKind: OutputKind,
  moderateOutputs: boolean,
  result: RenderResult,
): Promise<SlotOutcome> {
  if (result.kind === 'refused') return { kind: 'blocked' };
  if (result.kind === 'failed') return result;
  if (moderateOutputs) {
    const verdict = await deps.moderation.checkOutput({
      userId: ownerId,
      runId,
      slotIndex,
      content: result.content,
    });
    if (verdict === 'blocked') return { kind: 'blocked' };
  }
  const assetId = await deps.media.storeGeneratedOutput({
    ownerId,
    runId,
    slotIndex,
    mediaType: outputKind,
    content: result.content,
  });
  return { kind: 'delivered', assetId };
}
async function recordOutcome(
  deps: RenderSlotDeps,
  runId: RunId,
  slotIndex: number,
  outcome: SlotOutcome,
): Promise<void> {
  await deps.uow.run(async (tx) => {
    const run = await deps.runs.getForUpdate(tx, runId);
    if (!run || run.isFinished || run.slot(slotIndex).status !== 'rendering') return;
    const now = deps.clock.now();
    if (outcome.kind === 'delivered') run.deliverSlot(slotIndex, outcome.assetId, now);
    else if (outcome.kind === 'blocked') run.blockSlot(slotIndex, now);
    else run.failSlot(slotIndex, outcome.failureCode, now);
    await deps.runs.save(tx, run);
    if (run.slots.every(isTerminalSlot)) {
      await enqueueTask(deps.queue, tx, GENERATION_TASKS.finalizeRun, { runId });
    } else if (slotIndex === 0 && executableDefinition(run.toState()).rendering.anchorFirst) {
      await enqueueRenders(tx, deps.queue, run, ['pending']);
    }
  });
}
