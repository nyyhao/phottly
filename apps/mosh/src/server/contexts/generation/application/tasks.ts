import { taskSpec } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
export const GENERATION_TASKS = {
  executeRun: taskSpec<{
    runId: RunId;
  }>({
    name: 'generation.execute-run',
    maxAttempts: 3,
    jobKey: ({ runId }) => `run:${runId}`,
  }),
  renderSlot: taskSpec<{
    runId: RunId;
    slotIndex: number;
  }>({
    name: 'generation.render-slot',
    maxAttempts: 4,
    jobKey: ({ runId, slotIndex }) => `run:${runId}:slot:${slotIndex}`,
  }),
  finalizeRun: taskSpec<{
    runId: RunId;
  }>({
    name: 'generation.finalize-run',
    maxAttempts: 5,
    jobKey: ({ runId }) => `run:${runId}:finalize`,
  }),
  cancelProviderTasks: taskSpec<{
    runId: RunId;
  }>({
    name: 'generation.cancel-provider-tasks',
    maxAttempts: 3,
    jobKey: ({ runId }) => `run:${runId}:cancel`,
  }),
  sweepStuckRuns: taskSpec<Record<string, never>>({
    name: 'generation.sweep-stuck-runs',
    maxAttempts: 3,
    jobKey: () => 'generation:sweep-stuck-runs',
  }),
};
