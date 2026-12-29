import { decodeCursor, encodeCursor, type Cursor, type Page } from '@/server/kernel/application/cursor';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { Workflow } from '../../domain/workflow';
import { WorkflowRun, type WorkflowRunState } from '../../domain/workflow-run';
import type {
  GenerationNodeRequest,
  GenerationPort,
  GenerationRunOutcome,
  MediaPort,
  StartGenerationNodeRequest,
  UsableWorkflowAsset,
  WorkflowListFilter,
  WorkflowQueries,
  WorkflowRepository,
  WorkflowRunListFilter,
  WorkflowRunQueries,
  WorkflowRunRepository,
} from '../ports';
export function inMemoryWorkflows(): WorkflowRepository &
  WorkflowQueries & {
    all(): readonly Workflow[];
  } {
  const byId = new Map<WorkflowId, Workflow>();
  return {
    all: () => [...byId.values()],
    insert: async (_tx: Transaction, workflow: Workflow) => {
      byId.set(workflow.id, workflow);
    },
    get: async (ownerId: UserId, id: WorkflowId) => {
      const found = byId.get(id);
      return found && found.ownerId === ownerId ? found : null;
    },
    save: async (_tx: Transaction, workflow: Workflow) => {
      byId.set(workflow.id, workflow);
    },
    delete: async (_tx: Transaction, id: WorkflowId) => {
      byId.delete(id);
    },
    list: async (ownerId: UserId, filter: WorkflowListFilter): Promise<Page<Workflow>> => {
      const matching = [...byId.values()]
        .filter((workflow) => workflow.ownerId === ownerId)
        .sort(compareNewestUpdatedFirst);
      return paginate(matching, filter, (workflow) => workflow.updatedAt);
    },
  };
}
export function inMemoryWorkflowRuns(): WorkflowRunRepository &
  WorkflowRunQueries & {
    all(): readonly WorkflowRunState[];
    list(filter: WorkflowRunListFilter): readonly WorkflowRunState[];
  } {
  const byId = new Map<WorkflowRunId, WorkflowRunState>();
  return {
    all: () => [...byId.values()],
    list: (filter) =>
      [...byId.values()].filter(
        (state) => filter.workflowId === undefined || state.workflowId === filter.workflowId,
      ),
    insert: async (_tx: Transaction, run: WorkflowRun) => {
      byId.set(run.id, run.toState());
    },
    getForUpdate: async (_tx: Transaction, id: WorkflowRunId) => {
      const state = byId.get(id);
      return state ? WorkflowRun.rehydrate(state) : null;
    },
    save: async (_tx: Transaction, run: WorkflowRun) => {
      byId.set(run.id, run.toState());
    },
    findByGenerationRunId: async (generationRunId: RunId) => {
      for (const state of byId.values()) {
        const nodeRun = state.nodeRuns.find((entry) => entry.generationRunId === generationRunId);
        if (nodeRun) return { workflowRunId: state.id, nodeId: nodeRun.nodeId };
      }
      return null;
    },
    getRun: async (ownerId: UserId, id: WorkflowRunId) => {
      const state = byId.get(id);
      return state && state.ownerId === ownerId ? state : null;
    },
  };
}
function compareNewestUpdatedFirst(a: Workflow, b: Workflow): number {
  const byTime = b.updatedAt.getTime() - a.updatedAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}
function isAfterCursor(time: Date, id: string, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  if (time.getTime() !== cursorTime) return time.getTime() < cursorTime;
  return id < cursor.id;
}
function paginate<
  Item extends {
    id: string;
  },
>(
  sorted: readonly Item[],
  page: {
    cursor?: string;
    limit: number;
  },
  timeOf: (item: Item) => Date,
): Page<Item> {
  const eligible = page.cursor
    ? sorted.filter((item) => isAfterCursor(timeOf(item), item.id, decodeCursor(page.cursor!)))
    : sorted;
  const items = eligible.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    eligible.length > page.limit && last
      ? encodeCursor({ createdAt: timeOf(last).toISOString(), id: last.id })
      : null;
  return { items, nextCursor };
}
export type FakeGenerationRun = {
  readonly request: StartGenerationNodeRequest;
  status: GenerationRunOutcome;
  deliveredAssetIds: readonly AssetId[];
};
export type FakeGenerationPortOptions = {
  quoteCredits?: (request: GenerationNodeRequest) => number;
  refuseModes?: ReadonlySet<string>;
};
function fakeRunId(n: number): RunId {
  return `00000000-0000-7000-9000-${String(n).padStart(12, '0')}` as RunId;
}
export function fakeGenerationPort(options: FakeGenerationPortOptions = {}): GenerationPort & {
  runs: ReadonlyMap<RunId, FakeGenerationRun>;
  cancelled: readonly RunId[];
  finish(
    runId: RunId,
    outcome: 'completed' | 'failed' | 'cancelled',
    deliveredAssetIds?: readonly AssetId[],
  ): void;
} {
  const runs = new Map<RunId, FakeGenerationRun>();
  const byClientRequestId = new Map<string, RunId>();
  const cancelled: RunId[] = [];
  let counter = 0;
  return {
    runs,
    cancelled,
    quote: async (_actor: Actor, request: GenerationNodeRequest) => ({
      credits: options.quoteCredits ? options.quoteCredits(request) : 10,
    }),
    start: async (_actor: Actor, request: StartGenerationNodeRequest) => {
      const existing = byClientRequestId.get(request.clientRequestId);
      if (existing) return { runId: existing };
      if (options.refuseModes?.has(request.mode)) {
        throw new AppError('invalid', 'generation.invalid_input', 'This mode refused the request.', {
          details: { mode: request.mode },
        });
      }
      counter += 1;
      const runId = fakeRunId(counter);
      byClientRequestId.set(request.clientRequestId, runId);
      runs.set(runId, { request, status: 'queued', deliveredAssetIds: [] });
      return { runId };
    },
    getRun: async (_actor: Actor, runId: RunId) => {
      const run = runs.get(runId);
      if (!run) throw new AppError('not_found', 'generation.run_not_found', 'This run could not be found.');
      return { status: run.status, deliveredAssetIds: run.deliveredAssetIds };
    },
    cancel: async (_actor: Actor, runId: RunId) => {
      cancelled.push(runId);
      const run = runs.get(runId);
      if (run) run.status = 'cancelled';
    },
    finish: (runId, outcome, deliveredAssetIds = []) => {
      const run = runs.get(runId);
      if (!run) throw new Error(`fakeGenerationPort: no run ${runId}`);
      run.status = outcome;
      run.deliveredAssetIds = outcome === 'completed' ? deliveredAssetIds : [];
    },
  };
}
export function fakeMediaPort(usable: readonly UsableWorkflowAsset[] = []): MediaPort {
  const byId = new Map(usable.map((asset) => [asset.id, asset]));
  return {
    findUsableAssets: async (_ownerId: UserId, assetIds: readonly AssetId[]) =>
      assetIds.map((id) => byId.get(id)).filter((asset): asset is UsableWorkflowAsset => asset !== undefined),
  };
}
