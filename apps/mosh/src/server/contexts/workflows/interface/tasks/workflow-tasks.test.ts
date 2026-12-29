import { describe, expect, it } from 'vitest';
import type { QueueJob, RegisteredTask } from '@/server/kernel/application/tasks';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { workflowTasks, type WorkflowTaskUseCases } from './workflow-tasks';
const workflowRunId = '0190a000-0000-7000-8000-0000000000a1';
const runId = '0190a000-0000-7000-8000-0000000000b2';
function harness(overrides: Partial<WorkflowTaskUseCases> = {}) {
  const calls: {
    name: string;
    args: unknown;
  }[] = [];
  const record =
    (name: string) =>
    async (args: unknown): Promise<void> => {
      calls.push({ name, args });
    };
  const useCases: WorkflowTaskUseCases = {
    advanceWorkflowRun: record('advanceWorkflowRun'),
    onGenerationRunFinished: record('onGenerationRunFinished'),
    ...overrides,
  };
  const tasks = new Map(workflowTasks(useCases).map((task) => [task.name, task]));
  const job: QueueJob = {
    attempt: 1,
    maxAttempts: 5,
    logger: recordingLogger(),
    schedule: async () => {},
  };
  const run = (name: string, payload: unknown) => (tasks.get(name) as RegisteredTask).run(payload, job);
  return { run, calls, tasks };
}
describe('workflow tasks', () => {
  it('registers the advance-run and on-generation-run-finished tasks', () => {
    expect([...harness().tasks.keys()]).toEqual(['workflows.advance-run', 'workflows.on-generation-run-finished']);
  });
  it('runs advanceWorkflowRun for a valid payload', async () => {
    const { run, calls } = harness();
    await run('workflows.advance-run', { workflowRunId });
    expect(calls).toEqual([{ name: 'advanceWorkflowRun', args: { workflowRunId } }]);
  });
  it('drops an invalid advance-run payload rather than throw', async () => {
    const { run, calls } = harness();
    await run('workflows.advance-run', { workflowRunId: 'not-a-uuid' });
    expect(calls).toEqual([]);
  });
  it('lets advanceWorkflowRun’s error propagate, so the queue retries', async () => {
    const { run } = harness({
      advanceWorkflowRun: async () => {
        throw new Error('db blip');
      },
    });
    await expect(run('workflows.advance-run', { workflowRunId })).rejects.toThrow('db blip');
  });
  it('runs onGenerationRunFinished with the plain run id for a valid payload', async () => {
    const { run, calls } = harness();
    await run('workflows.on-generation-run-finished', { runId });
    expect(calls).toEqual([{ name: 'onGenerationRunFinished', args: runId }]);
  });
  it('drops an invalid on-generation-run-finished payload rather than throw', async () => {
    const { run, calls } = harness();
    await run('workflows.on-generation-run-finished', { runId: 'not-a-uuid' });
    expect(calls).toEqual([]);
  });
  it('lets onGenerationRunFinished’s error propagate, so the queue retries', async () => {
    const { run } = harness({
      onGenerationRunFinished: async () => {
        throw new Error('db blip');
      },
    });
    await expect(run('workflows.on-generation-run-finished', { runId })).rejects.toThrow('db blip');
  });
});
