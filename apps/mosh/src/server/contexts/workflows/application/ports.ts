import type { Page } from '@/server/kernel/application/cursor';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import type { Workflow } from '../domain/workflow';
import type { WorkflowRun, WorkflowRunState } from '../domain/workflow-run';
export interface WorkflowRepository {
  insert(tx: Transaction, workflow: Workflow): Promise<void>;
  get(ownerId: UserId, id: WorkflowId, tx?: Transaction): Promise<Workflow | null>;
  save(tx: Transaction, workflow: Workflow): Promise<void>;
  delete(tx: Transaction, id: WorkflowId): Promise<void>;
}
export type WorkflowListFilter = {
  readonly cursor?: string;
  readonly limit: number;
};
export interface WorkflowQueries {
  list(ownerId: UserId, filter: WorkflowListFilter): Promise<Page<Workflow>>;
}
export interface WorkflowRunRepository {
  insert(tx: Transaction, run: WorkflowRun): Promise<void>;
  getForUpdate(tx: Transaction, id: WorkflowRunId): Promise<WorkflowRun | null>;
  save(tx: Transaction, run: WorkflowRun): Promise<void>;
  findByGenerationRunId(generationRunId: RunId): Promise<{
    readonly workflowRunId: WorkflowRunId;
    readonly nodeId: string;
  } | null>;
}
export type WorkflowRunListFilter = {
  readonly workflowId?: WorkflowId;
  readonly cursor?: string;
  readonly limit: number;
};
export interface WorkflowRunQueries {
  getRun(ownerId: UserId, id: WorkflowRunId): Promise<WorkflowRunState | null>;
}
export type GenerationRunOutcome = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
export type GenerationRunStatus = {
  readonly status: GenerationRunOutcome;
  readonly deliveredAssetIds: readonly AssetId[];
};
export type GenerationNodeRequest = {
  readonly model?: string;
  readonly mode: string;
  readonly subjectPersonaId: PersonaId | null;
  readonly outputs: number;
  readonly input: Readonly<Record<string, unknown>>;
};
export type StartGenerationNodeRequest = GenerationNodeRequest & {
  readonly clientRequestId: string;
  readonly workflowRunId: WorkflowRunId;
  readonly workflowNodeId: string;
};
export interface GenerationPort {
  quote(
    actor: Actor,
    request: GenerationNodeRequest,
  ): Promise<{
    readonly credits: number;
  }>;
  start(
    actor: Actor,
    request: StartGenerationNodeRequest,
  ): Promise<{
    readonly runId: RunId;
  }>;
  getRun(actor: Actor, runId: RunId): Promise<GenerationRunStatus>;
  cancel(actor: Actor, runId: RunId): Promise<void>;
}
export type UsableWorkflowAsset = {
  readonly id: AssetId;
  readonly mediaType: 'image' | 'video';
};
export interface MediaPort {
  findUsableAssets(ownerId: UserId, assetIds: readonly AssetId[]): Promise<readonly UsableWorkflowAsset[]>;
}
