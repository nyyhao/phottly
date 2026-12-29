import {
  createWorkflowBody,
  listWorkflowsQuery,
  updateWorkflowBody,
  workflowParams,
  workflowRunParams,
  type StartWorkflowRunResponse,
  type WorkflowResponse,
  type WorkflowRunStateResponse,
} from '@/contracts/workflows';
import type { WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { makeCancelWorkflowRun } from '../../application/cancel-workflow-run';
import type { makeCreateWorkflow } from '../../application/create-workflow';
import type { makeDeleteWorkflow } from '../../application/delete-workflow';
import type { makeGetWorkflow } from '../../application/get-workflow';
import type { makeGetWorkflowRun } from '../../application/get-workflow-run';
import type { makeListWorkflows } from '../../application/list-workflows';
import type { makeQuoteWorkflowRun } from '../../application/quote-workflow-run';
import type { makeStartWorkflowRun, StartWorkflowRunResult } from '../../application/start-workflow-run';
import type { makeUpdateWorkflow } from '../../application/update-workflow';
import type { Workflow } from '../../domain/workflow';
import type { WorkflowRunState } from '../../domain/workflow-run';
export type WorkflowsHttpUseCases = {
  readonly listWorkflows: ReturnType<typeof makeListWorkflows>;
  readonly createWorkflow: ReturnType<typeof makeCreateWorkflow>;
  readonly getWorkflow: ReturnType<typeof makeGetWorkflow>;
  readonly updateWorkflow: ReturnType<typeof makeUpdateWorkflow>;
  readonly deleteWorkflow: ReturnType<typeof makeDeleteWorkflow>;
  readonly startWorkflowRun: ReturnType<typeof makeStartWorkflowRun>;
  readonly quoteWorkflowRun: ReturnType<typeof makeQuoteWorkflowRun>;
  readonly getWorkflowRun: ReturnType<typeof makeGetWorkflowRun>;
  readonly cancelWorkflowRun: ReturnType<typeof makeCancelWorkflowRun>;
};
type DefineRoute = ReturnType<typeof createRouteFactory>;
export function createWorkflowsRoutes(defineRoute: DefineRoute, getUseCases: () => WorkflowsHttpUseCases) {
  return {
    listWorkflows: defineRoute({
      access: 'user',
      query: listWorkflowsQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listWorkflows(actor, query);
        return { items: page.items.map(toWorkflowResponse), nextCursor: page.nextCursor };
      },
    }),
    createWorkflow: defineRoute({
      access: 'user',
      body: createWorkflowBody,
      successStatus: 201,
      async handle({ actor, body }) {
        const workflow = await getUseCases().createWorkflow({
          actor,
          name: body.name,
          graph: body.graph,
          layout: body.layout,
        });
        return toWorkflowResponse(workflow);
      },
    }),
    getWorkflow: defineRoute({
      access: 'user',
      params: workflowParams,
      async handle({ actor, params }) {
        return toWorkflowResponse(await getUseCases().getWorkflow(actor, params.id as WorkflowId));
      },
    }),
    updateWorkflow: defineRoute({
      access: 'user',
      params: workflowParams,
      body: updateWorkflowBody,
      async handle({ actor, params, body }) {
        const workflow = await getUseCases().updateWorkflow({
          actor,
          id: params.id as WorkflowId,
          name: body.name,
          graph: body.graph,
          layout: body.layout,
        });
        return toWorkflowResponse(workflow);
      },
    }),
    deleteWorkflow: defineRoute({
      access: 'user',
      params: workflowParams,
      async handle({ actor, params }) {
        await getUseCases().deleteWorkflow(actor, params.id as WorkflowId);
      },
    }),
    startWorkflowRun: defineRoute({
      access: 'user',
      params: workflowParams,
      successStatus: 201,
      async handle({ actor, params }) {
        return toStartWorkflowRunResponse(await getUseCases().startWorkflowRun(actor, params.id as WorkflowId));
      },
    }),
    quoteWorkflowRun: defineRoute({
      access: 'user',
      params: workflowParams,
      successStatus: 201,
      async handle({ actor, params }) {
        return await getUseCases().quoteWorkflowRun(actor, params.id as WorkflowId);
      },
    }),
    getWorkflowRun: defineRoute({
      access: 'user',
      params: workflowRunParams,
      async handle({ actor, params }) {
        return toWorkflowRunStateResponse(await getUseCases().getWorkflowRun(actor, params.id as WorkflowRunId));
      },
    }),
    cancelWorkflowRun: defineRoute({
      access: 'user',
      params: workflowRunParams,
      async handle({ actor, params }) {
        return toWorkflowRunStateResponse(
          await getUseCases().cancelWorkflowRun(actor, params.id as WorkflowRunId),
        );
      },
    }),
  };
}
function toWorkflowResponse(workflow: Workflow): WorkflowResponse {
  return {
    id: workflow.id,
    ownerId: workflow.ownerId,
    name: workflow.name,
    graph: workflow.graph,
    layout: workflow.layout ?? null,
    createdAt: workflow.createdAt.toISOString(),
    updatedAt: workflow.updatedAt.toISOString(),
  };
}
function toStartWorkflowRunResponse(result: StartWorkflowRunResult): StartWorkflowRunResponse {
  return { workflowRunId: result.workflowRunId, status: result.status, quotedCredits: result.quotedCredits };
}
function toWorkflowRunStateResponse(state: WorkflowRunState): WorkflowRunStateResponse {
  return {
    id: state.id,
    workflowId: state.workflowId,
    ownerId: state.ownerId,
    graph: state.graph,
    status: state.status,
    quotedCredits: state.quotedCredits,
    nodeRuns: state.nodeRuns.map((nodeRun) => ({
      nodeId: nodeRun.nodeId,
      status: nodeRun.status,
      generationRunId: nodeRun.generationRunId,
      outputAssetIds: [...nodeRun.outputAssetIds],
    })),
    createdAt: state.createdAt.toISOString(),
    finishedAt: state.finishedAt?.toISOString() ?? null,
  };
}
