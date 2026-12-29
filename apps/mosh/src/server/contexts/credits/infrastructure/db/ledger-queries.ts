import { and, desc, eq, getColumns, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { LedgerEntry, LedgerListFilter, LedgerQueries } from '../../application/ports';
import { toEntry } from './ledger-repository';
import { balances, ledgerEntries } from './schema';
export function createLedgerQueries(db: Database): LedgerQueries {
  return {
    async getBalance(userId: UserId) {
      const [row] = await db
        .select({ balance: balances.balance })
        .from(balances)
        .where(eq(balances.userId, userId));
      return row?.balance ?? 0;
    },
    async listLedger(filter: LedgerListFilter): Promise<Page<LedgerEntry>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = typeof ledgerEntries.$inferSelect & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(ledgerEntries), createdAtText: sql<string>`${ledgerEntries.createdAt}::text` })
        .from(ledgerEntries)
        .where(
          and(
            filter.userId === undefined ? undefined : eq(ledgerEntries.userId, filter.userId),
            after === undefined
              ? undefined
              : sql`(${ledgerEntries.createdAt}, ${ledgerEntries.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toEntry),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
  };
}
