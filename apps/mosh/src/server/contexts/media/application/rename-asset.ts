import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { rename, type Asset } from '../domain/asset';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type RenameAssetCommand = {
  readonly assetId: AssetId;
  readonly name: string | null;
};
export type RenameAssetDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
};
export const makeRenameAsset =
  (deps: RenameAssetDeps) =>
  async (actor: Actor, command: RenameAssetCommand): Promise<Asset> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const asset = await deps.assets.findById(command.assetId);
    if (!asset) throw mediaErrors.assetNotFound();
    if (!actor.isAdmin && (asset.ownerId !== actor.userId || asset.archivedAt !== null))
      throw mediaErrors.assetNotFound();
    const renamed = rename(asset, command.name);
    await deps.uow.run((tx) => deps.assets.save(tx, renamed));
    return renamed;
  };
