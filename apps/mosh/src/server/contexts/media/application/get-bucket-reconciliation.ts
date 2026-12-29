import type { Actor } from '@/server/kernel/application/ports';
import type { BucketReconciliation } from '../domain/bucket-reconcile';
import { reconcileBucket } from '../domain/bucket-reconcile';
import { mediaErrors } from './errors';
import type { AssetRepository, BlobStore } from './ports';
export type GetBucketReconciliationDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
};
export const makeGetBucketReconciliation =
  (deps: GetBucketReconciliationDeps) =>
  async (
    actor: Actor,
    options: {
      readonly prefix?: string;
      readonly limit?: number;
    },
  ): Promise<BucketReconciliation> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    const [{ objects, truncated }, tracked] = await Promise.all([
      deps.blobStore.list(options.prefix, options.limit ?? 200000),
      deps.assets.listAllKeys(),
    ]);
    return reconcileBucket(objects, tracked, truncated);
  };
