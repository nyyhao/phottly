import type { Clock, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import { isTerminalSlot } from '../domain/run/run-slot';
import { enqueueRenders } from './execute-run';
import type { ProviderCallsPort, RunRepository, StuckRunsPort } from './ports';
import { GENERATION_TASKS } from './tasks';
export type SweepStuckRunsDeps = {
  readonly stuckRuns: StuckRunsPort;
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly providerCalls: ProviderCallsPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
  readonly staleAfterMs: number;
};
export type SweepStuckRunsResult = {
  readonly swept: number;
};
export const makeSweepStuckRuns = (deps: SweepStuckRunsDeps) => async (): Promise<SweepStuckRunsResult> => {
  const staleBefore = new Date(deps.clock.now().getTime() - deps.staleAfterMs);
  const stuckRunIds = await deps.stuckRuns.findStuckRuns(staleBefore);
  let swept = 0;
  for (const runId of stuckRunIds) {
    await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || (run.status !== 'queued' && run.status !== 'running')) return;
      for (const slot of run.slots) {
        if (isTerminalSlot(slot)) await deps.providerCalls.closeOpenRenderCalls(tx, run.id, slot.index, 'failed');
      }
      if (run.status === 'queued' || run.stage === 'planning') {
        await enqueueTask(deps.queue, tx, GENERATION_TASKS.executeRun, { runId: run.id });
      } else if (run.slots.every(isTerminalSlot)) {
        await enqueueTask(deps.queue, tx, GENERATION_TASKS.finalizeRun, { runId: run.id });
      } else {
        await enqueueRenders(tx, deps.queue, run, ['pending', 'rendering']);
      }
      swept += 1;
    });
  }
  return { swept };
};
