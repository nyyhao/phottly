import type { Actor } from '@/server/kernel/application/ports';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type StorageStats = {
  readonly count: number;
  readonly totalBytes: number;
};
export type GetStorageStatsDeps = {
  readonly assets: AssetRepository;
};
export const makeGetStorageStats =
  (deps: GetStorageStatsDeps) =>
  async (actor: Actor): Promise<StorageStats> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    return deps.assets.countAll();
  };
