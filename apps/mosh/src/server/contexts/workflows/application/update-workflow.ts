import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { WorkflowId } from '@/server/kernel/domain/brand';
import { validateGraph } from '../domain/graph';
import { updateWorkflow, type Workflow } from '../domain/workflow';
import { workflowsErrors } from './errors';
import { assertImageInputsUsable } from './graph-assets';
import type { MediaPort, WorkflowRepository } from './ports';
export type UpdateWorkflowCommand = {
  readonly actor: Actor;
  readonly id: WorkflowId;
  readonly name?: string;
  readonly graph?: unknown;
  readonly layout?: unknown;
};
export type UpdateWorkflowDeps = {
  readonly uow: UnitOfWork;
  readonly workflows: WorkflowRepository;
  readonly media: MediaPort;
  readonly clock: Clock;
};
export const makeUpdateWorkflow =
  (deps: UpdateWorkflowDeps) =>
  async (command: UpdateWorkflowCommand): Promise<Workflow> => {
    if (command.actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const ownerId = command.actor.userId;
    const graph = command.graph === undefined ? undefined : validateGraph(command.graph);
    if (graph) await assertImageInputsUsable(deps.media, ownerId, graph);
    return deps.uow.run(async (tx) => {
      const workflow = await deps.workflows.get(ownerId, command.id, tx);
      if (!workflow) throw workflowsErrors.workflowNotFound();
      const updated = updateWorkflow(
        workflow,
        { name: command.name, graph, layout: command.layout },
        deps.clock.now(),
      );
      await deps.workflows.save(tx, updated);
      return updated;
    });
  };
