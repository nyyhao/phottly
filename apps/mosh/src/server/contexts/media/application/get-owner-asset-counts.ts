import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { AssetPurpose } from '../domain/vocabulary';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type GetOwnerAssetCountsDeps = {
  readonly assets: AssetRepository;
};
export const makeGetOwnerAssetCounts =
  (deps: GetOwnerAssetCountsDeps) =>
  async (actor: Actor, ownerId: UserId): Promise<ReadonlyMap<AssetPurpose, number>> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    return deps.assets.countForOwnerByPurpose(ownerId);
  };
