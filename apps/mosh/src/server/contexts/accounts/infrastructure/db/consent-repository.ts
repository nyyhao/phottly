import { and, desc, eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { ConsentRepository } from '../../application/ports';
import type { ConsentRecord } from '../../domain/consent';
import type { ConsentKind } from '../../domain/vocabulary';
import { consents } from './schema';
export function createConsentRepository(db: Database): ConsentRepository {
  return {
    async insert(tx: Transaction, record: ConsentRecord) {
      await toDbTransaction(tx).insert(consents).values(row(record));
    },
    async getCurrent(userId: UserId, kind: ConsentKind, tx?: Transaction) {
      const [current] = await executorFor(db, tx)
        .select()
        .from(consents)
        .where(and(eq(consents.userId, userId), eq(consents.kind, kind)))
        .orderBy(desc(consents.decidedAt))
        .limit(1);
      return current ? toRecord(current) : null;
    },
    async listHistory(userId: UserId, tx?: Transaction) {
      const rows = await executorFor(db, tx)
        .select()
        .from(consents)
        .where(eq(consents.userId, userId))
        .orderBy(desc(consents.decidedAt));
      return rows.map(toRecord);
    },
  };
}
type ConsentRow = typeof consents.$inferSelect;
function toRecord(row: ConsentRow): ConsentRecord {
  return {
    id: row.id,
    userId: row.userId as UserId,
    kind: row.kind,
    decision: row.decision,
    version: row.version,
    providers: row.providers,
    dataCategories: row.dataCategories,
    source: row.source,
    decidedAt: row.decidedAt,
  };
}
function row(record: ConsentRecord): typeof consents.$inferInsert {
  return {
    id: record.id,
    userId: record.userId,
    kind: record.kind,
    decision: record.decision,
    version: record.version,
    providers: [...record.providers],
    dataCategories: [...record.dataCategories],
    source: record.source,
    decidedAt: record.decidedAt,
  };
}
