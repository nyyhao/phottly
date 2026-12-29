import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { invalidGraph } from './errors';
import { validateGraph, type WorkflowGraph } from './graph';
export type Workflow = {
  readonly id: WorkflowId;
  readonly ownerId: UserId;
  readonly name: string;
  readonly graph: WorkflowGraph;
  readonly layout: unknown;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};
export const MAX_NAME_LENGTH = 120;
export function normalizeName(value: string): string {
  const trimmed = value.trim().slice(0, MAX_NAME_LENGTH);
  if (trimmed.length === 0) throw invalidGraph('A workflow needs a name.');
  return trimmed;
}
export type CreateWorkflowInput = {
  readonly id: WorkflowId;
  readonly ownerId: UserId;
  readonly name: string;
  readonly graph: unknown;
  readonly layout?: unknown;
  readonly now: Date;
};
export function createWorkflow(input: CreateWorkflowInput): Workflow {
  return {
    id: input.id,
    ownerId: input.ownerId,
    name: normalizeName(input.name),
    graph: validateGraph(input.graph),
    layout: input.layout ?? null,
    createdAt: input.now,
    updatedAt: input.now,
  };
}
export function updateWorkflow(
  workflow: Workflow,
  changes: {
    name?: string;
    graph?: unknown;
    layout?: unknown;
  },
  now: Date,
): Workflow {
  return {
    ...workflow,
    name: changes.name === undefined ? workflow.name : normalizeName(changes.name),
    graph: changes.graph === undefined ? workflow.graph : validateGraph(changes.graph),
    layout: changes.layout === undefined ? workflow.layout : changes.layout,
    updatedAt: now,
  };
}
