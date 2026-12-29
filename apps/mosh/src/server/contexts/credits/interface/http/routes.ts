import { z } from 'zod';
import {
  adjustCreditsRequest,
  balanceQuery,
  ledgerQuery,
  type AdjustCreditsResponse,
  type BalanceResponse,
  type LedgerPageResponse,
} from '@/contracts/credits';
import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { AdjustCommand } from '../../application/adjust';
import type { ListLedgerQuery } from '../../application/list-ledger';
import type { LedgerEntry } from '../../application/ports';
import type { MovementResult } from '../../application/spend';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type CreditsRouteUseCases = {
  readonly getBalance: (actor: Actor, userId?: UserId) => Promise<number>;
  readonly listLedger: (actor: Actor, query: ListLedgerQuery) => Promise<Page<LedgerEntry>>;
  readonly adjust: (actor: Actor, command: AdjustCommand) => Promise<MovementResult>;
};
const targetParams = z.object({ id: z.uuid().transform((id) => id as UserId) });
function mapLedgerEntry(entry: LedgerEntry): LedgerPageResponse['items'][number] {
  return {
    id: entry.id,
    userId: entry.userId,
    delta: entry.delta,
    balanceAfter: entry.balanceAfter,
    reason: entry.reason,
    reference: entry.reference,
    idempotencyKey: entry.idempotencyKey,
    note: entry.note,
    actorUserId: entry.actorUserId,
    createdAt: entry.createdAt.toISOString(),
  };
}
function requireIdempotencyKey(request: Request): string {
  const key = request.headers.get('idempotency-key');
  if (!key)
    throw new AppError(
      'invalid',
      'kernel.missing_idempotency_key',
      'An Idempotency-Key header is required for this request.',
    );
  return key;
}
export function createCreditsRoutes(defineRoute: DefineRoute, getUseCases: () => CreditsRouteUseCases) {
  return {
    getBalance: defineRoute({
      access: 'user',
      query: balanceQuery,
      handle: async ({ actor, query }): Promise<BalanceResponse> => ({
        balance: await getUseCases().getBalance(actor, query.userId as UserId | undefined),
      }),
    }),
    getLedger: defineRoute({
      access: 'user',
      query: ledgerQuery,
      handle: async ({ actor, query }): Promise<LedgerPageResponse> => {
        const page = await getUseCases().listLedger(actor, {
          userId: query.userId as UserId | undefined,
          cursor: query.cursor,
          limit: query.limit,
        });
        return { items: page.items.map(mapLedgerEntry), nextCursor: page.nextCursor };
      },
    }),
    adjust: defineRoute({
      access: 'admin',
      params: targetParams,
      body: adjustCreditsRequest,
      handle: async ({ actor, params, body, request }): Promise<AdjustCreditsResponse> => {
        const idempotencyKey = requireIdempotencyKey(request);
        const result = await getUseCases().adjust(actor, {
          userId: params.id,
          delta: body.delta,
          note: body.note,
          idempotencyKey,
        });
        return { entryId: result.entryId, balance: result.balance };
      },
    }),
  };
}
