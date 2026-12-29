import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import type { RunStatus, Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import { runDeliveryUrls, toRunView, type RunView } from './get-run';
import type { MediaPort, RunQueries } from './ports';
export type ListRunsQuery = {
  readonly surface?: Surface;
  readonly subjectPersonaId?: PersonaId;
  readonly status?: RunStatus;
  readonly cursor?: string;
  readonly limit: number;
};
export type ListRunsDeps = {
  readonly runQueries: RunQueries;
  readonly media: MediaPort;
};
export const makeListRuns =
  (deps: ListRunsDeps) =>
  async (actor: Actor, query: ListRunsQuery): Promise<Page<RunView>> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const page = await deps.runQueries.listRuns(actor.userId, query);
    const deliveryUrls = await runDeliveryUrls(deps.media, actor.userId, page.items);
    return { items: page.items.map((state) => toRunView(state, deliveryUrls)), nextCursor: page.nextCursor };
  };
