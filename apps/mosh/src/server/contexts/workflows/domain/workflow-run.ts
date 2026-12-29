import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { corruptWorkflowRun, illegalRunTransition, invalidGraph } from './errors';
import { dependenciesOf, generationNodes, type WorkflowGraph } from './graph';
import type { WorkflowRunStatus } from './vocabulary';
import {
  attachGenerationRun,
  beginNodeRun,
  cancelNodeRun,
  completeNodeRun,
  failNodeRun,
  isTerminalNodeRun,
  skipNodeRun,
  waitingNodeRun,
  type WorkflowNodeRun,
} from './workflow-node-run';
export type WorkflowRunState = {
  readonly id: WorkflowRunId;
  readonly workflowId: WorkflowId;
  readonly ownerId: UserId;
  readonly graph: WorkflowGraph;
  readonly status: WorkflowRunStatus;
  readonly quotedCredits: number;
  readonly nodeRuns: readonly WorkflowNodeRun[];
  readonly createdAt: Date;
  readonly finishedAt: Date | null;
};
export type NewWorkflowRun = {
  readonly id: WorkflowRunId;
  readonly workflowId: WorkflowId;
  readonly ownerId: UserId;
  readonly graph: WorkflowGraph;
  readonly quotedCredits: number;
};
const TERMINAL_RUN_STATUSES: ReadonlySet<WorkflowRunStatus> = new Set(['completed', 'failed', 'cancelled']);
export class WorkflowRun {
  private state: WorkflowRunState;
  private constructor(state: WorkflowRunState) {
    this.state = state;
  }
  static create(run: NewWorkflowRun, now: Date): WorkflowRun {
    if (!Number.isInteger(run.quotedCredits) || run.quotedCredits < 0) {
      throw invalidGraph('The quoted price must be a non-negative integer.', { quotedCredits: run.quotedCredits });
    }
    const nodeRuns = generationNodes(run.graph).map((node) => waitingNodeRun(node.id));
    if (nodeRuns.length === 0) throw invalidGraph('A workflow run needs at least one generation node.');
    return new WorkflowRun({
      ...run,
      status: 'running',
      nodeRuns,
      createdAt: now,
      finishedAt: null,
    });
  }
  static rehydrate(state: WorkflowRunState): WorkflowRun {
    const context = { workflowRunId: state.id };
    const graphNodeIds = new Set(generationNodes(state.graph).map((node) => node.id));
    const nodeRunIds = new Set(state.nodeRuns.map((nodeRun) => nodeRun.nodeId));
    if (nodeRunIds.size !== state.nodeRuns.length)
      throw corruptWorkflowRun('a node id has more than one run', context);
    if (graphNodeIds.size !== nodeRunIds.size || [...graphNodeIds].some((id) => !nodeRunIds.has(id))) {
      throw corruptWorkflowRun('node runs do not match the graph snapshot', context);
    }
    if (TERMINAL_RUN_STATUSES.has(state.status) && !state.nodeRuns.every(isTerminalNodeRun)) {
      throw corruptWorkflowRun('a finished workflow run has unfinished nodes', {
        ...context,
        status: state.status,
      });
    }
    const completedAny = state.nodeRuns.some((nodeRun) => nodeRun.status === 'completed');
    if (state.status === 'completed' && !completedAny)
      throw corruptWorkflowRun('a completed workflow run delivered nothing', context);
    if (state.status === 'failed' && completedAny)
      throw corruptWorkflowRun('a failed workflow run delivered something', context);
    return new WorkflowRun({ ...state, nodeRuns: [...state.nodeRuns] });
  }
  get id(): WorkflowRunId {
    return this.state.id;
  }
  get ownerId(): UserId {
    return this.state.ownerId;
  }
  get workflowId(): WorkflowId {
    return this.state.workflowId;
  }
  get graph(): WorkflowGraph {
    return this.state.graph;
  }
  get status(): WorkflowRunStatus {
    return this.state.status;
  }
  get nodeRuns(): readonly WorkflowNodeRun[] {
    return this.state.nodeRuns;
  }
  get isFinished(): boolean {
    return TERMINAL_RUN_STATUSES.has(this.state.status);
  }
  get readyToFinalize(): boolean {
    return this.state.status === 'running' && this.state.nodeRuns.every(isTerminalNodeRun);
  }
  toState(): WorkflowRunState {
    return this.state;
  }
  nodeRun(nodeId: string): WorkflowNodeRun {
    const nodeRun = this.state.nodeRuns.find((entry) => entry.nodeId === nodeId);
    if (!nodeRun)
      throw corruptWorkflowRun(`node "${nodeId}" has no run`, { workflowRunId: this.state.id, nodeId });
    return nodeRun;
  }
  claimReadyNodes(): readonly string[] {
    this.requireRunning('claim nodes');
    const completed = new Set(
      this.state.nodeRuns.filter((nodeRun) => nodeRun.status === 'completed').map((nodeRun) => nodeRun.nodeId),
    );
    const claimed: string[] = [];
    const nodeRuns = this.state.nodeRuns.map((nodeRun) => {
      if (nodeRun.status !== 'waiting') return nodeRun;
      const deps = dependenciesOf(this.state.graph, nodeRun.nodeId);
      if (!deps.every((dep) => completed.has(dep))) return nodeRun;
      claimed.push(nodeRun.nodeId);
      return beginNodeRun(nodeRun);
    });
    this.state = { ...this.state, nodeRuns };
    return claimed;
  }
  attachGenerationRun(nodeId: string, generationRunId: RunId): void {
    this.replaceNodeRun(nodeId, (nodeRun) => attachGenerationRun(nodeRun, generationRunId));
  }
  completeNode(nodeId: string, outputAssetIds: readonly AssetId[]): void {
    this.replaceNodeRun(nodeId, (nodeRun) => completeNodeRun(nodeRun, outputAssetIds));
  }
  failNode(nodeId: string): void {
    this.replaceNodeRun(nodeId, (nodeRun) => failNodeRun(nodeRun));
  }
  skipDownstreamOfFailures(): readonly string[] {
    this.requireRunning('skip nodes');
    const skipped: string[] = [];
    for (let changed = true; changed;) {
      changed = false;
      const blocking = new Set(
        this.state.nodeRuns
          .filter(
            (nodeRun) =>
              nodeRun.status === 'failed' || nodeRun.status === 'cancelled' || nodeRun.status === 'skipped',
          )
          .map((nodeRun) => nodeRun.nodeId),
      );
      this.state = {
        ...this.state,
        nodeRuns: this.state.nodeRuns.map((nodeRun) => {
          if (nodeRun.status !== 'waiting') return nodeRun;
          const deps = dependenciesOf(this.state.graph, nodeRun.nodeId);
          if (!deps.some((dep) => blocking.has(dep))) return nodeRun;
          changed = true;
          skipped.push(nodeRun.nodeId);
          return skipNodeRun(nodeRun);
        }),
      };
    }
    return skipped;
  }
  finalize(now: Date): void {
    this.requireRunning('finalize');
    if (!this.state.nodeRuns.every(isTerminalNodeRun))
      throw illegalRunTransition('finalize with unfinished nodes', this.state.status);
    const completedAny = this.state.nodeRuns.some((nodeRun) => nodeRun.status === 'completed');
    this.state = { ...this.state, status: completedAny ? 'completed' : 'failed', finishedAt: now };
  }
  cancel(now: Date): readonly WorkflowNodeRun[] {
    this.requireRunning('be cancelled');
    const toCancelExternally: WorkflowNodeRun[] = [];
    const nodeRuns = this.state.nodeRuns.map((nodeRun) => {
      if (isTerminalNodeRun(nodeRun)) return nodeRun;
      if (nodeRun.status === 'running' && nodeRun.generationRunId !== null) toCancelExternally.push(nodeRun);
      return cancelNodeRun(nodeRun);
    });
    this.state = { ...this.state, status: 'cancelled', nodeRuns, finishedAt: now };
    return toCancelExternally;
  }
  private replaceNodeRun(nodeId: string, change: (nodeRun: WorkflowNodeRun) => WorkflowNodeRun): void {
    this.requireRunning('change a node');
    const nodeRuns = this.state.nodeRuns.map((nodeRun) => (nodeRun.nodeId === nodeId ? change(nodeRun) : nodeRun));
    if (!nodeRuns.some((nodeRun) => nodeRun.nodeId === nodeId)) {
      throw corruptWorkflowRun(`node "${nodeId}" has no run`, { workflowRunId: this.state.id, nodeId });
    }
    this.state = { ...this.state, nodeRuns };
  }
  private requireRunning(action: string): void {
    if (this.state.status !== 'running') throw illegalRunTransition(action, this.state.status);
  }
}
