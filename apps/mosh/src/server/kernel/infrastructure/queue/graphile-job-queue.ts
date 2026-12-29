import { sql } from 'drizzle-orm';
import type { EnqueueOptions, JobQueue, Transaction } from '../../application/ports';
import { toDbTransaction } from '../db/client';
export const graphileJobQueue: JobQueue = {
  async enqueue(tx: Transaction, task: string, payload: Record<string, unknown>, options: EnqueueOptions = {}) {
    await toDbTransaction(tx).execute(sql`
      select graphile_worker.add_job(
        identifier => ${task},
        payload => ${JSON.stringify(payload)}::json,
        run_at => ${options.runAt ?? null}::timestamptz,
        max_attempts => ${options.maxAttempts ?? null}::integer,
        job_key => ${options.jobKey ?? null}::text,
        priority => ${options.priority ?? null}::integer
      )
    `);
  },
};
