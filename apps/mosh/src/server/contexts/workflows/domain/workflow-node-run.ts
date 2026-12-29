import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import { illegalNodeRunTransition } from './errors';
import type { WorkflowNodeRunStatus } from './vocabulary';
export type WorkflowNodeRun = {
  readonly nodeId: string;
  readonly status: WorkflowNodeRunStatus;
  readonly generationRunId: RunId | null;
  readonly outputAssetIds: readonly AssetId[];
};
const TERMINAL_NODE_RUN_STATUSES: ReadonlySet<WorkflowNodeRunStatus> = new Set([
  'completed',
  'failed',
  'skipped',
  'cancelled',
]);
export function isTerminalNodeRun(nodeRun: WorkflowNodeRun): boolean {
  return TERMINAL_NODE_RUN_STATUSES.has(nodeRun.status);
}
export function waitingNodeRun(nodeId: string): WorkflowNodeRun {
  return { nodeId, status: 'waiting', generationRunId: null, outputAssetIds: [] };
}
export function beginNodeRun(nodeRun: WorkflowNodeRun): WorkflowNodeRun {
  requireStatus(nodeRun, 'start', ['waiting']);
  return { ...nodeRun, status: 'running' };
}
export function attachGenerationRun(nodeRun: WorkflowNodeRun, generationRunId: RunId): WorkflowNodeRun {
  if (nodeRun.generationRunId === generationRunId) return nodeRun;
  requireStatus(nodeRun, 'attach a generation run', ['running']);
  if (nodeRun.generationRunId !== null)
    throw illegalNodeRunTransition(nodeRun.nodeId, 'attach a second generation run', nodeRun.status);
  return { ...nodeRun, generationRunId };
}
export function completeNodeRun(nodeRun: WorkflowNodeRun, outputAssetIds: readonly AssetId[]): WorkflowNodeRun {
  requireStatus(nodeRun, 'complete', ['running']);
  return { ...nodeRun, status: 'completed', outputAssetIds };
}
export function failNodeRun(nodeRun: WorkflowNodeRun): WorkflowNodeRun {
  requireStatus(nodeRun, 'fail', ['running']);
  return { ...nodeRun, status: 'failed' };
}
export function skipNodeRun(nodeRun: WorkflowNodeRun): WorkflowNodeRun {
  requireStatus(nodeRun, 'be skipped', ['waiting']);
  return { ...nodeRun, status: 'skipped' };
}
export function cancelNodeRun(nodeRun: WorkflowNodeRun): WorkflowNodeRun {
  requireStatus(nodeRun, 'be cancelled', ['waiting', 'running']);
  return { ...nodeRun, status: 'cancelled' };
}
function requireStatus(nodeRun: WorkflowNodeRun, action: string, allowed: readonly WorkflowNodeRunStatus[]): void {
  if (!allowed.includes(nodeRun.status)) throw illegalNodeRunTransition(nodeRun.nodeId, action, nodeRun.status);
}
