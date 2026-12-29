import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Transaction } from '../../application/ports';
export type Database = NodePgDatabase;
export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DbExecutor = Database | DbTransaction;
export function createDatabase(options: { url: string; poolMax: number; applicationName: string }): {
  db: Database;
  pool: Pool;
} {
  const pool = new Pool({
    connectionString: options.url,
    max: options.poolMax,
    application_name: options.applicationName,
  });
  return { db: drizzle({ client: pool }), pool };
}
export function toDbTransaction(tx: Transaction): DbTransaction {
  return tx as unknown as DbTransaction;
}
export function toApplicationTransaction(tx: DbTransaction): Transaction {
  return tx as unknown as Transaction;
}
export function executorFor(db: Database, tx?: Transaction): DbExecutor {
  return tx ? toDbTransaction(tx) : db;
}
