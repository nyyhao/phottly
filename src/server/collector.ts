import { configuration, paidMode } from '@phottly/saas/config';
import type { Rates } from '@phottly/saas/shared';
import { providers, type Provider } from '@/lib/catalog';
import type { Transport } from './providers/http';
import { refresh, type Runtime } from './generation';
import { library, type Library, pollInterval } from './store';

export async function collect(
  store: Library,
  rates: Rates,
  keyFor: (provider: Provider) => string | undefined,
  transport: Transport = fetch,
  download?: Runtime['download'],
) {
  const now = Date.now();
  const due = store.db
    .prepare(
      `SELECT id,owner FROM jobs WHERE owner!='' AND
    ((state='running' AND checkedAt<=?) OR (state='submitting' AND createdAt<?))
    ORDER BY checkedAt LIMIT 8`,
    )
    .all(now - pollInterval, now - 15 * 60_000);
  await Promise.allSettled(
    due.map(async (row) => {
      const workspace = store.forMember({ account: String(row.owner), rates });
      // A prior process may have stopped before it could store a provider task.
      // get() expires these submissions and refunds them without submitting again.
      const job = workspace.get(String(row.id));
      if (job.state !== 'running') return;
      const key = keyFor(job.settings.provider);
      if (!key) {
        workspace.release(job.id);
        return;
      }
      await refresh({ store: workspace, download, client: { key, fetch: transport } }, job);
    }),
  );
}

const worker = globalThis as typeof globalThis & { phottlyCollector?: NodeJS.Timeout };
export function startCollector() {
  if (worker.phottlyCollector || !paidMode()) return;
  let active = false;
  worker.phottlyCollector = setInterval(async () => {
    if (active) return;
    active = true;
    try {
      const config = configuration();
      await collect(library(config), config.rates, (id) => process.env[providers[id].key]?.trim());
    } catch {
      // The setup screen handles missing configuration. Never log inputs or provider errors.
    } finally {
      active = false;
    }
  }, pollInterval);
  worker.phottlyCollector.unref();
}
