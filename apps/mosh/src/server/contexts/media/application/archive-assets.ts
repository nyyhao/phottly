import type { Actor, Clock, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { archive } from '../domain/asset';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type ArchiveAssetsDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
  readonly clock: Clock;
};
export const makeArchiveAssets =
  (deps: ArchiveAssetsDeps) =>
  async (actor: Actor, ownerId: UserId, assetIds: readonly AssetId[], tx?: Transaction): Promise<void> => {
    if (actor.kind === 'user' && !actor.isAdmin && actor.userId !== ownerId) throw mediaErrors.assetNotFound();
    if (assetIds.length === 0) return;
    const run = async (t: Transaction) => {
      const owned = await deps.assets.findManyOwnedById(ownerId, assetIds);
      const now = deps.clock.now();
      for (const asset of owned) {
        if (asset.archivedAt !== null) continue;
        await deps.assets.save(t, archive(asset, now));
      }
    };
    if (tx) await run(tx);
    else await deps.uow.run(run);
  };
