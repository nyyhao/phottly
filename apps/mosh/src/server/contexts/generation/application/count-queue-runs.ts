import type { Actor } from '@/server/kernel/application/ports';
import type { AdminRunListFilter, AdminRunQueries } from './ports';
import { requireAdmin } from './require-admin';
export type CountQueueRunsDeps = {
  readonly adminRunQueries: AdminRunQueries;
};
export type CountQueueRunsFilter = Omit<AdminRunListFilter, 'cursor' | 'limit'>;
export const makeCountQueueRuns =
  (deps: CountQueueRunsDeps) =>
  async (actor: Actor, filter: CountQueueRunsFilter): Promise<number> => {
    requireAdmin(actor);
    return deps.adminRunQueries.countQueue(filter);
  };
