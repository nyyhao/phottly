import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId } from '@/server/kernel/domain/brand';
import { generationErrors } from './errors';
import type { MediaPort, RunRepository } from './ports';
export type DeleteRunDeps = {
  readonly uow: UnitOfWork;
  readonly runs: RunRepository;
  readonly media: MediaPort;
  readonly clock: Clock;
};
export const makeDeleteRun =
  (deps: DeleteRunDeps) =>
  async (actor: Actor, runId: RunId): Promise<void> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    await deps.uow.run(async (tx) => {
      const run = await deps.runs.getForUpdate(tx, runId);
      if (!run || (!actor.isAdmin && run.ownerId !== actor.userId)) throw generationErrors.runNotFound();
      if (run.deletedAt !== null) return;
      if (!run.isFinished) throw generationErrors.runNotFinished();
      const deliveredAssetIds = run.slots
        .filter((slot) => slot.status === 'delivered' && slot.assetId !== null)
        .map((slot) => slot.assetId!);
      run.delete(deps.clock.now());
      await deps.runs.save(tx, run);
      if (deliveredAssetIds.length > 0) await deps.media.archiveAssets(tx, run.ownerId, deliveredAssetIds);
    });
  };
