import type { Actor } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { Asset } from '../domain/asset';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type ListDerivedAssetsDeps = {
  readonly assets: AssetRepository;
};
export const makeListDerivedAssets =
  (deps: ListDerivedAssetsDeps) =>
  async (actor: Actor, ownerId: UserId, runId: RunId): Promise<readonly Asset[]> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    if (!actor.isAdmin && actor.userId !== ownerId) throw mediaErrors.assetNotFound();
    return deps.assets.findDerivedByRun(ownerId, runId);
  };
