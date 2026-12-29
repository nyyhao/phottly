import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { AdminRunQueries } from './ports';
import { requireAdmin } from './require-admin';
export type CountOwnerRunsDeps = {
  readonly adminRunQueries: AdminRunQueries;
};
export const makeCountOwnerRuns =
  (deps: CountOwnerRunsDeps) =>
  async (actor: Actor, ownerId: UserId): Promise<number> => {
    requireAdmin(actor);
    return deps.adminRunQueries.countForOwner(ownerId);
  };
