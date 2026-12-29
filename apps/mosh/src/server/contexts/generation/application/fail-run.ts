import type { Clock, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import type { FailureCode } from '../domain/vocabulary';
import type { ProviderCallsPort, RunRepository } from './ports';
import { endRun, type EndRunDeps } from './settle-run';
import { GENERATION_TASKS } from './tasks';
export type FailRunDeps = EndRunDeps & {
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly providerCalls: ProviderCallsPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
};
export const makeFailRun =
  (deps: FailRunDeps) =>
  async ({
    runId,
    slotIndex,
    failureCode,
  }: {
    runId: RunId;
    slotIndex?: number;
    failureCode: FailureCode;
  }): Promise<void> => {
    await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || run.isFinished) return;
      const now = deps.clock.now();
      if (slotIndex === undefined) {
        run.fail(failureCode, now);
        await deps.providerCalls.closeOpenRenderCalls(tx, runId, null, 'failed');
      } else {
        const slot = run.slot(slotIndex);
        if (slot.status !== 'pending' && slot.status !== 'rendering') return;
        if (run.stage === 'planning') {
          run.fail(failureCode, now);
          await deps.providerCalls.closeOpenRenderCalls(tx, runId, null, 'failed');
        } else {
          run.failSlot(slotIndex, failureCode, now);
          await deps.providerCalls.closeOpenRenderCalls(tx, runId, slotIndex, 'failed');
        }
      }
      if (run.isFinished) await endRun(tx, deps, run);
      await deps.runs.save(tx, run);
      if (!run.isFinished && run.stage === 'finalizing') {
        await enqueueTask(deps.queue, tx, GENERATION_TASKS.finalizeRun, { runId });
      }
    });
  };
