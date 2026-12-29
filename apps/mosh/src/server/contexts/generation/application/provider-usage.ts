import type { Actor } from '@/server/kernel/application/ports';
import type { Provider } from '../domain/vocabulary';
import type { AdminRunQueries, ProviderUsageCount } from './ports';
import { requireAdmin } from './require-admin';
export type ProviderUsageDeps = {
  readonly adminRunQueries: AdminRunQueries;
};
export type ProviderUsageReport = {
  readonly calls: readonly ProviderUsageCount[];
  readonly fallbacks: readonly {
    readonly provider: Provider;
    readonly count: number;
  }[];
};
export const makeProviderUsage =
  (deps: ProviderUsageDeps) =>
  async (actor: Actor, since: Date): Promise<ProviderUsageReport> => {
    requireAdmin(actor);
    const [calls, fallbacks] = await Promise.all([
      deps.adminRunQueries.providerUsage(since),
      deps.adminRunQueries.providerFallbacks(since),
    ]);
    return { calls, fallbacks };
  };
