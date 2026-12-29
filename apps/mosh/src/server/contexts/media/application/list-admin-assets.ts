import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { Asset } from '../domain/asset';
import { mediaErrors } from './errors';
import type { AdminAssetFilter, AssetRepository } from './ports';
export type ListAdminAssetsQuery = AdminAssetFilter;
export type ListAdminAssetsDeps = {
  readonly assets: AssetRepository;
};
export const makeListAdminAssets =
  (deps: ListAdminAssetsDeps) =>
  async (actor: Actor, query: ListAdminAssetsQuery): Promise<Page<Asset>> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    return deps.assets.listAdmin(query);
  };
