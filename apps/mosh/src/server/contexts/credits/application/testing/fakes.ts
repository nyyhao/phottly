import { type Cursor, decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { creditsErrors } from '../errors';
import type { LedgerEntry, LedgerListFilter, LedgerQueries, LedgerRepository } from '../ports';
export function inMemoryLedger(): LedgerRepository &
  LedgerQueries & {
    entries(): readonly LedgerEntry[];
  } {
  const balances = new Map<UserId, number>();
  const entriesByKey = new Map<string, LedgerEntry>();
  const entries: LedgerEntry[] = [];
  return {
    entries: () => entries,
    lockBalance: async (_tx: Transaction, userId: UserId) => {
      const existing = balances.get(userId);
      if (existing !== undefined) return existing;
      balances.set(userId, 0);
      return 0;
    },
    findByIdempotencyKey: async (_tx: Transaction, idempotencyKey: string) =>
      entriesByKey.get(idempotencyKey) ?? null,
    record: async (_tx: Transaction, entry: LedgerEntry) => {
      if (entriesByKey.has(entry.idempotencyKey)) throw creditsErrors.idempotencyKeyConflict(entry.idempotencyKey);
      entriesByKey.set(entry.idempotencyKey, entry);
      entries.push(entry);
      balances.set(entry.userId, entry.balanceAfter);
    },
    getBalance: async (userId: UserId) => balances.get(userId) ?? 0,
    listLedger: async (filter: LedgerListFilter): Promise<Page<LedgerEntry>> => {
      const matching = entries
        .filter((entry) => filter.userId === undefined || entry.userId === filter.userId)
        .sort(compareNewestFirst);
      return paginate(matching, filter);
    },
  };
}
function compareNewestFirst(a: LedgerEntry, b: LedgerEntry): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}
function isAfterCursor(candidate: LedgerEntry, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time < cursorTime;
  return candidate.id < cursor.id;
}
function paginate(
  sorted: readonly LedgerEntry[],
  page: {
    cursor?: string;
    limit: number;
  },
): Page<LedgerEntry> {
  const eligible = page.cursor ? sorted.filter((item) => isAfterCursor(item, decodeCursor(page.cursor!))) : sorted;
  const items = eligible.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    eligible.length > page.limit && last
      ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
      : null;
  return { items, nextCursor };
}
