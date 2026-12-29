import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId } from '@/server/kernel/domain/brand';
import { isTerminalSlot } from '../domain/run/run-slot';
import type { RunRepository } from './ports';
import { endRun, type EndRunDeps } from './settle-run';
export type FinalizeRunDeps = EndRunDeps & {
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly clock: Clock;
};
export const makeFinalizeRun =
  (deps: FinalizeRunDeps) =>
  async ({ runId }: { runId: RunId }): Promise<void> => {
    await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || run.status !== 'running' || !run.slots.every(isTerminalSlot)) return;
      run.finalize(deps.clock.now());
      await endRun(tx, deps, run);
      await deps.runs.save(tx, run);
    });
  };
