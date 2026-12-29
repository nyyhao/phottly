import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { creditsErrors } from './errors';
import type { LedgerEntry, LedgerQueries } from './ports';
export type ListLedgerQuery = {
  readonly userId?: UserId;
  readonly cursor?: string;
  readonly limit: number;
};
export type ListLedgerDeps = {
  readonly ledgerQueries: LedgerQueries;
};
export const makeListLedger =
  (deps: ListLedgerDeps) =>
  async (actor: Actor, query: ListLedgerQuery): Promise<Page<LedgerEntry>> => {
    if (actor.kind !== 'user') throw creditsErrors.actorNotUser();
    if (query.userId !== undefined && query.userId !== actor.userId && !actor.isAdmin)
      throw creditsErrors.balanceForbidden();
    const userId = actor.isAdmin ? query.userId : actor.userId;
    return deps.ledgerQueries.listLedger({ userId, cursor: query.cursor, limit: query.limit });
  };
