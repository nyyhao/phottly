import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { imagePromptDocumentSchema, type ImagePromptDocument } from '@/modes/image-to-json/document';
import type { ModeKey } from '../domain/modes/mode-keys';
import { findModeDefinition, isStartableMode } from '../domain/modes/registry';
import { GenerationRun, type GenerationRunState } from '../domain/run/generation-run';
import type { RunSlot } from '../domain/run/run-slot';
import type { FailureCode, RunStage, RunStatus, SlotStatus, Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { MediaPort, RunQueries } from './ports';
export type RunSlotView = {
  readonly index: number;
  readonly status: SlotStatus;
  readonly title: string | null;
  readonly failureCode: FailureCode | null;
  readonly assetId: AssetId | null;
  readonly deliveryUrl: string | null;
  readonly document: ImagePromptDocument | null;
};
export type RunView = {
  readonly id: RunId;
  readonly mode: ModeKey;
  readonly surface: Surface;
  readonly subjectPersonaId: PersonaId | null;
  readonly status: RunStatus;
  readonly stage: RunStage | null;
  readonly requestedOutputs: number;
  readonly deliveredCount: number;
  readonly chargedCredits: number;
  readonly refundedCredits: number;
  readonly failure: {
    readonly code: FailureCode;
    readonly message: string;
  } | null;
  readonly createdAt: Date;
  readonly startedAt: Date | null;
  readonly finishedAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly referenceAssetIds: readonly AssetId[];
  readonly slots: readonly RunSlotView[];
};
export type GetRunDeps = {
  readonly runQueries: RunQueries;
  readonly media: MediaPort;
};
export const makeGetRun =
  (deps: GetRunDeps) =>
  async (actor: Actor, runId: RunId): Promise<RunView> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const state = actor.isAdmin
      ? await deps.runQueries.getAnyRun(runId)
      : await deps.runQueries.getRun(actor.userId, runId);
    if (!state) throw generationErrors.runNotFound();
    return toRunView(state, await runDeliveryUrls(deps.media, state.ownerId, [state]));
  };
export function toRunView(state: GenerationRunState, deliveryUrls: ReadonlyMap<AssetId, string>): RunView {
  const run = GenerationRun.rehydrate(state);
  return {
    id: state.id,
    mode: state.mode,
    surface: state.surface,
    subjectPersonaId: state.subjectPersonaId,
    status: state.status,
    stage: state.stage,
    requestedOutputs: state.slots.length,
    deliveredCount: run.deliveredCount,
    chargedCredits: state.pricing.chargedCredits,
    refundedCredits: state.pricing.refundedCredits,
    failure: state.failure,
    createdAt: state.createdAt,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
    cancelledAt: state.cancelledAt,
    referenceAssetIds: referenceAssetIds(state),
    slots: state.slots.map((slot) => ({
      index: slot.index,
      status: slot.status,
      title: slot.title,
      failureCode: slot.failureCode,
      assetId: slot.assetId,
      deliveryUrl: slot.assetId ? (deliveryUrls.get(slot.assetId) ?? null) : null,
      document: slotDocument(state, slot),
    })),
  };
}
function referenceAssetIds(state: GenerationRunState): AssetId[] {
  const definition = findModeDefinition(state.mode);
  if (!definition || !isStartableMode(definition)) return [];
  const input = state.input as Readonly<Record<string, unknown>>;
  return definition.input.references.flatMap((reference) => {
    if (reference.kind !== 'asset') return [];
    const value = input[reference.field];
    const ids = Array.isArray(value) ? value : [value];
    return ids.filter((id): id is AssetId => typeof id === 'string');
  });
}
function slotDocument(state: GenerationRunState, slot: RunSlot): ImagePromptDocument | null {
  if (state.mode !== 'image_to_json') return null;
  const parsed = imagePromptDocumentSchema.safeParse(slot.plan?.document);
  return parsed.success ? parsed.data : null;
}
export async function runDeliveryUrls(
  media: MediaPort,
  ownerId: UserId,
  states: readonly GenerationRunState[],
): Promise<ReadonlyMap<AssetId, string>> {
  const assetIds = [
    ...new Set(
      states.flatMap((state) =>
        state.slots.map((slot) => slot.assetId).filter((id): id is AssetId => id !== null),
      ),
    ),
  ];
  return assetIds.length > 0 ? media.deliveryUrls(ownerId, assetIds) : new Map();
}
