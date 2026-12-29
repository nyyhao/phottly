import { AppError } from '@/server/kernel/domain/errors';
export function invalidGraph(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'workflows.invalid_graph', reason, { details });
}
export function illegalRunTransition(action: string, status: string): AppError {
  return new AppError(
    'conflict',
    'workflows.illegal_run_transition',
    `A ${status} workflow run cannot ${action}.`,
    {
      details: { action, status },
    },
  );
}
export function illegalNodeRunTransition(nodeId: string, action: string, status: string): AppError {
  return new AppError(
    'conflict',
    'workflows.illegal_node_run_transition',
    `Node "${nodeId}" is ${status} and cannot ${action}.`,
    {
      details: { nodeId, action, status },
    },
  );
}
export function corruptWorkflowRun(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('internal', 'workflows.corrupt_run', `Workflow run state is inconsistent: ${reason}`, {
    details,
  });
}
