import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { WorkflowId } from '@/server/kernel/domain/brand';
import { validateGraph } from '../domain/graph';
import { createWorkflow, type Workflow } from '../domain/workflow';
import { assertImageInputsUsable } from './graph-assets';
import { workflowsErrors } from './errors';
import type { MediaPort, WorkflowRepository } from './ports';
export type CreateWorkflowCommand = {
  readonly actor: Actor;
  readonly name: string;
  readonly graph: unknown;
  readonly layout?: unknown;
};
export type CreateWorkflowDeps = {
  readonly uow: UnitOfWork;
  readonly workflows: WorkflowRepository;
  readonly media: MediaPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeCreateWorkflow =
  (deps: CreateWorkflowDeps) =>
  async (command: CreateWorkflowCommand): Promise<Workflow> => {
    if (command.actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const ownerId = command.actor.userId;
    const graph = validateGraph(command.graph);
    await assertImageInputsUsable(deps.media, ownerId, graph);
    const workflow = createWorkflow({
      id: deps.ids.newId() as WorkflowId,
      ownerId,
      name: command.name,
      graph,
      layout: command.layout,
      now: deps.clock.now(),
    });
    await deps.uow.run((tx) => deps.workflows.insert(tx, workflow));
    return workflow;
  };
