import { sql } from 'drizzle-orm';
import type { RunId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { StuckRunsPort } from '../../application/ports';
export function createStuckRunsPort(db: Database): StuckRunsPort {
  return {
    async findStuckRuns(updatedBefore) {
      const result = await db.execute<{
        id: string;
      }>(sql`
        select r.id
        from generation.runs r
        where r.status in ('queued', 'running')
          and r.updated_at < ${updatedBefore}
          and not exists (
            select 1
            from graphile_worker.jobs j
            where j.key = 'run:' || r.id
               or j.key = 'run:' || r.id || ':finalize'
               or exists (
                 select 1
                 from generation.run_slots s
                 where s.run_id = r.id
                   and j.key = 'run:' || r.id || ':slot:' || s.index
               )
          )
      `);
      return result.rows.map((row) => row.id as RunId);
    },
  };
}
