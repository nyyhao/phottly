import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { creditsErrors } from './errors';
import type { LedgerQueries } from './ports';
export type GetBalanceDeps = {
  readonly ledgerQueries: LedgerQueries;
};
export const makeGetBalance =
  (deps: GetBalanceDeps) =>
  async (actor: Actor, userId?: UserId): Promise<number> => {
    if (actor.kind !== 'user') throw creditsErrors.actorNotUser();
    if (userId !== undefined && userId !== actor.userId && !actor.isAdmin) throw creditsErrors.balanceForbidden();
    return deps.ledgerQueries.getBalance(userId ?? actor.userId);
  };
