import type { Actor } from '@/server/kernel/application/ports';
import type { WorkflowId } from '@/server/kernel/domain/brand';
import { workflowsErrors } from './errors';
import { quoteNodes, type NodeQuotes } from './quote-nodes';
import type { GenerationPort, WorkflowRepository } from './ports';
export type QuoteWorkflowRunResult = NodeQuotes;
export type QuoteWorkflowRunDeps = {
  readonly workflows: WorkflowRepository;
  readonly generation: GenerationPort;
};
export const makeQuoteWorkflowRun =
  (deps: QuoteWorkflowRunDeps) =>
  async (actor: Actor, workflowId: WorkflowId): Promise<QuoteWorkflowRunResult> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const workflow = await deps.workflows.get(actor.userId, workflowId);
    if (!workflow) throw workflowsErrors.workflowNotFound();
    return quoteNodes(deps.generation, actor, workflow.graph);
  };
