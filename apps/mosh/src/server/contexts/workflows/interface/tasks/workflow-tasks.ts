import { z } from 'zod';
import type { RegisteredTask } from '@/server/kernel/application/tasks';
import type { RunId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { defineTaskHandler } from '@/server/kernel/interface/queue/task-handler';
import type { makeAdvanceWorkflowRun } from '../../application/advance-workflow-run';
import type { makeOnGenerationRunFinished } from '../../application/on-generation-run-finished';
import { WORKFLOW_TASKS } from '../../application/tasks';
export type WorkflowTaskUseCases = {
  readonly advanceWorkflowRun: ReturnType<typeof makeAdvanceWorkflowRun>;
  readonly onGenerationRunFinished: ReturnType<typeof makeOnGenerationRunFinished>;
};
const advanceRunPayload = z.object({ workflowRunId: z.uuid().transform((id) => id as WorkflowRunId) });
const onGenerationRunFinishedPayload = z.object({ runId: z.uuid().transform((id) => id as RunId) });
export function workflowTasks(useCases: WorkflowTaskUseCases): RegisteredTask[] {
  return [
    defineTaskHandler({
      spec: WORKFLOW_TASKS.advanceRun,
      payload: advanceRunPayload,
      async handle({ workflowRunId }) {
        await useCases.advanceWorkflowRun({ workflowRunId });
      },
    }),
    defineTaskHandler({
      spec: WORKFLOW_TASKS.onGenerationRunFinished,
      payload: onGenerationRunFinishedPayload,
      async handle({ runId }) {
        await useCases.onGenerationRunFinished(runId);
      },
    }),
  ];
}
