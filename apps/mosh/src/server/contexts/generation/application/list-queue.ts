import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { ModeKey } from '../domain/modes/mode-keys';
import type { ModelKey } from '../domain/models/model-keys';
import type { GenerationRunState } from '../domain/run/generation-run';
import type { FailureCode, RunStage, RunStatus, Surface } from '../domain/vocabulary';
import type { AdminRunListFilter, AdminRunQueries } from './ports';
import { requireAdmin } from './require-admin';
export type AdminQueueEntry = {
  readonly id: RunId;
  readonly ownerId: UserId;
  readonly mode: ModeKey;
  readonly surface: Surface;
  readonly status: RunStatus;
  readonly stage: RunStage | null;
  readonly requestedOutputs: number;
  readonly deliveredCount: number;
  readonly chargedCredits: number;
  readonly model: ModelKey | null;
  readonly prompt: string | null;
  readonly failure: {
    readonly code: FailureCode;
    readonly message: string;
  } | null;
  readonly createdAt: Date;
  readonly startedAt: Date | null;
  readonly finishedAt: Date | null;
};
export type ListQueueQuery = {
  readonly status?: RunStatus;
  readonly ownerId?: UserId;
  readonly mode?: ModeKey;
  readonly cursor?: string;
  readonly limit: number;
};
export type ListQueueDeps = {
  readonly adminRunQueries: AdminRunQueries;
};
export const makeListQueue =
  (deps: ListQueueDeps) =>
  async (actor: Actor, query: ListQueueQuery): Promise<Page<AdminQueueEntry>> => {
    requireAdmin(actor);
    const page = await deps.adminRunQueries.listQueue(query satisfies AdminRunListFilter);
    return { items: page.items.map(toQueueEntry), nextCursor: page.nextCursor };
  };
function toQueueEntry(state: GenerationRunState): AdminQueueEntry {
  return {
    id: state.id,
    ownerId: state.ownerId,
    mode: state.mode,
    surface: state.surface,
    status: state.status,
    stage: state.stage,
    requestedOutputs: state.slots.length,
    deliveredCount: state.slots.filter((slot) => slot.status === 'delivered').length,
    chargedCredits: state.pricing.chargedCredits,
    model: state.renderModel,
    prompt: promptFromPlan(state.slots[0]?.plan ?? null),
    failure: state.failure,
    createdAt: state.createdAt,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
  };
}
function promptFromPlan(plan: GenerationRunState['slots'][number]['plan'] | null): string | null {
  const prompt = plan?.prompt;
  return typeof prompt === 'string' ? prompt : null;
}
