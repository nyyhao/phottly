import type { Actor, Clock, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import { generationErrors } from './errors';
import { runDeliveryUrls, toRunView, type RunView } from './get-run';
import type { MediaPort, ProviderCallsPort, RunRepository } from './ports';
import { endRun, type EndRunDeps } from './settle-run';
import { GENERATION_TASKS } from './tasks';
export type CancelRunDeps = EndRunDeps & {
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly providerCalls: ProviderCallsPort;
  readonly media: MediaPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
};
export const makeCancelRun =
  (deps: CancelRunDeps) =>
  async (actor: Actor, runId: RunId): Promise<RunView> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const state = await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || (!actor.isAdmin && run.ownerId !== actor.userId)) throw generationErrors.runNotFound();
      if (run.isFinished) return run.toState();
      const by = run.ownerId === actor.userId ? 'owner' : 'admin';
      run.cancel(by, deps.clock.now());
      await deps.providerCalls.closeOpenRenderCalls(tx, runId, null, 'cancelled');
      await endRun(tx, deps, run);
      await deps.runs.save(tx, run);
      await enqueueTask(deps.queue, tx, GENERATION_TASKS.cancelProviderTasks, { runId });
      return run.toState();
    });
    return toRunView(state, await runDeliveryUrls(deps.media, state.ownerId, [state]));
  };
