import { sql } from 'drizzle-orm';
import { healthResponse } from '@/contracts/health';
import type { Logger } from '@/server/kernel/application/ports';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import { getPlatform } from '../app';
import { defineRoute } from '../http';
type DefineRoute = ReturnType<typeof createRouteFactory>;
const HEALTH_CHECK_TIMEOUT_MS = 2000;
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}
async function checkQuery(
  db: Database,
  logger: Logger,
  check: string,
  query: ReturnType<typeof sql>,
): Promise<'healthy' | 'unreachable'> {
  try {
    await withTimeout(db.execute(query), HEALTH_CHECK_TIMEOUT_MS);
    return 'healthy';
  } catch (error) {
    logger.warn('Health check failed', { check, error });
    return 'unreachable';
  }
}
export function createHealthRoutes(defineRoute: DefineRoute, getDb: () => Database) {
  return {
    check: defineRoute({
      access: 'public',
      handle: async ({ logger }) => {
        const db = getDb();
        const [database, queue] = await Promise.all([
          checkQuery(db, logger, 'database', sql`select 1`),
          checkQuery(db, logger, 'queue', sql`select 1 from graphile_worker.jobs limit 1`),
        ]);
        const healthy = database === 'healthy' && queue === 'healthy';
        const body = healthResponse.parse({
          status: healthy ? 'healthy' : 'degraded',
          timestamp: new Date().toISOString(),
          checks: { database, queue },
        });
        return Response.json(body, { status: healthy ? 200 : 503 });
      },
    }),
  };
}
export const healthRoutes = createHealthRoutes(defineRoute, () => getPlatform().db);
