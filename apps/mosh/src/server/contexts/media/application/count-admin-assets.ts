import type { Actor } from '@/server/kernel/application/ports';
import { mediaErrors } from './errors';
import type { AdminAssetFilter, AssetRepository } from './ports';
export type CountAdminAssetsDeps = {
  readonly assets: AssetRepository;
};
export type CountAdminAssetsFilter = Omit<AdminAssetFilter, 'cursor' | 'limit'>;
export const makeCountAdminAssets =
  (deps: CountAdminAssetsDeps) =>
  async (actor: Actor, filter: CountAdminAssetsFilter): Promise<number> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    return deps.assets.countAdmin(filter);
  };
