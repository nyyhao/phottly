import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { runMigrations } from 'graphile-worker';
import { createDatabase } from './client';
export const MIGRATIONS_FOLDER = path.resolve('src/server/kernel/infrastructure/db/migrations');
export async function migrateDatabase(url: string): Promise<void> {
  const { db, pool } = createDatabase({ url, poolMax: 1, applicationName: 'phottly-migrate' });
  try {
    await migrate(db, {
      migrationsFolder: MIGRATIONS_FOLDER,
      migrationsSchema: 'drizzle',
      migrationsTable: 'migrations',
    });
  } finally {
    await pool.end();
  }
  await runMigrations({ connectionString: url });
}
