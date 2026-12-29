import { eq, inArray, sql } from 'drizzle-orm';
import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { toDbTransaction, type Database, type DbExecutor } from '@/server/kernel/infrastructure/db/client';
import type { WorkflowRunRepository } from '../../application/ports';
import { validateGraph, type WorkflowGraph } from '../../domain/graph';
import type { WorkflowNodeRun } from '../../domain/workflow-node-run';
import { WorkflowRun, type WorkflowRunState } from '../../domain/workflow-run';
import { workflowNodeRuns, workflowRuns } from './schema';
export function createWorkflowRunRepository(db: Database): WorkflowRunRepository {
  return {
    async insert(tx, run) {
      const executor = toDbTransaction(tx);
      const state = run.toState();
      await executor.insert(workflowRuns).values(runRow(state));
      if (state.nodeRuns.length > 0) {
        await executor
          .insert(workflowNodeRuns)
          .values(state.nodeRuns.map((nodeRun) => nodeRunRow(state.id, nodeRun)));
      }
    },
    async getForUpdate(tx, id) {
      const executor = toDbTransaction(tx);
      const [row] = await executor.select().from(workflowRuns).where(eq(workflowRuns.id, id)).for('update');
      return row ? load(executor, row) : null;
    },
    async save(tx, run) {
      const executor = toDbTransaction(tx);
      const state = run.toState();
      const {
        id: _id,
        workflowId: _workflowId,
        userId: _userId,
        createdAt: _createdAt,
        ...changes
      } = runRow(state);
      await executor.update(workflowRuns).set(changes).where(eq(workflowRuns.id, state.id));
      if (state.nodeRuns.length > 0) {
        await executor
          .insert(workflowNodeRuns)
          .values(state.nodeRuns.map((nodeRun) => nodeRunRow(state.id, nodeRun)))
          .onConflictDoUpdate({
            target: [workflowNodeRuns.workflowRunId, workflowNodeRuns.nodeId],
            set: {
              status: sql`excluded.status`,
              generationRunId: sql`excluded.generation_run_id`,
              outputAssetIds: sql`excluded.output_asset_ids`,
            },
          });
      }
    },
    async findByGenerationRunId(generationRunId: RunId) {
      const [row] = await db
        .select({ workflowRunId: workflowNodeRuns.workflowRunId, nodeId: workflowNodeRuns.nodeId })
        .from(workflowNodeRuns)
        .where(eq(workflowNodeRuns.generationRunId, generationRunId));
      return row ? { workflowRunId: row.workflowRunId as WorkflowRunId, nodeId: row.nodeId } : null;
    },
  };
}
export type RunRow = typeof workflowRuns.$inferSelect;
type NodeRunRow = typeof workflowNodeRuns.$inferSelect;
async function load(executor: DbExecutor, row: RunRow): Promise<WorkflowRun> {
  const [state] = await loadStates(executor, [row]);
  return WorkflowRun.rehydrate(state!);
}
export async function loadStates(executor: DbExecutor, rows: readonly RunRow[]): Promise<WorkflowRunState[]> {
  if (rows.length === 0) return [];
  const nodeRunRows = await executor
    .select()
    .from(workflowNodeRuns)
    .where(
      inArray(
        workflowNodeRuns.workflowRunId,
        rows.map((row) => row.id),
      ),
    );
  const nodeRunsByRun = Map.groupBy(nodeRunRows, (nodeRun) => nodeRun.workflowRunId);
  return rows.map((row) => toState(row, nodeRunsByRun.get(row.id) ?? []));
}
function toState(row: RunRow, nodeRunRows: readonly NodeRunRow[]): WorkflowRunState {
  const corrupt = (reason: string, cause?: unknown) =>
    new AppError('internal', 'workflows.corrupt_run', `Stored workflow run is inconsistent: ${reason}`, {
      details: { workflowRunId: row.id },
      cause,
    });
  let graph: WorkflowGraph;
  try {
    graph = validateGraph(row.graphSnapshot);
  } catch (cause) {
    throw corrupt('the graph snapshot is not valid', cause);
  }
  return {
    id: row.id as WorkflowRunId,
    workflowId: row.workflowId as WorkflowId,
    ownerId: row.userId as UserId,
    graph,
    status: row.status,
    quotedCredits: row.quotedCredits,
    nodeRuns: nodeRunRows.map(toNodeRun),
    createdAt: row.createdAt,
    finishedAt: row.finishedAt,
  };
}
function toNodeRun(row: NodeRunRow): WorkflowNodeRun {
  return {
    nodeId: row.nodeId,
    status: row.status,
    generationRunId: row.generationRunId as RunId | null,
    outputAssetIds: (row.outputAssetIds ?? []).map((id) => id as AssetId),
  };
}
function runRow(state: WorkflowRunState): typeof workflowRuns.$inferInsert {
  return {
    id: state.id,
    workflowId: state.workflowId,
    userId: state.ownerId,
    graphSnapshot: state.graph,
    status: state.status,
    quotedCredits: state.quotedCredits,
    createdAt: state.createdAt,
    finishedAt: state.finishedAt,
  };
}
function nodeRunRow(workflowRunId: WorkflowRunId, nodeRun: WorkflowNodeRun): typeof workflowNodeRuns.$inferInsert {
  return {
    workflowRunId,
    nodeId: nodeRun.nodeId,
    status: nodeRun.status,
    generationRunId: nodeRun.generationRunId,
    outputAssetIds: [...nodeRun.outputAssetIds],
  };
}
