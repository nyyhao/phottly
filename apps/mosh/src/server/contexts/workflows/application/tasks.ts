import { taskSpec } from '@/server/kernel/application/tasks';
import type { RunId, WorkflowRunId } from '@/server/kernel/domain/brand';
export const WORKFLOW_TASKS = {
  advanceRun: taskSpec<{
    workflowRunId: WorkflowRunId;
  }>({
    name: 'workflows.advance-run',
    maxAttempts: 5,
    jobKey: ({ workflowRunId }) => `workflow:${workflowRunId}:advance`,
  }),
  onGenerationRunFinished: taskSpec<{
    runId: RunId;
  }>({
    name: 'workflows.on-generation-run-finished',
    maxAttempts: 5,
    jobKey: ({ runId }) => `workflow:generation-run:${runId}:finished`,
  }),
};
