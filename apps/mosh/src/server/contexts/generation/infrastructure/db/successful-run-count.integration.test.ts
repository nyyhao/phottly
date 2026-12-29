import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRunRepository } from './run-repository';
import { createSuccessfulRunCount } from './successful-run-count';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const successfulRunCount = createSuccessfulRunCount(db);
function baseRun(overrides: Partial<NewGenerationRun> = {}) {
  return GenerationRun.create(
    {
      id: randomUUID() as RunId,
      ownerId: owner,
      mode: 'posts',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input: {},
      renderModel: 'nano-banana-2',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 115,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: randomUUID() as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
      ...overrides,
    },
    new Date(),
  );
}
async function insertCompletedRun(): Promise<void> {
  const run = baseRun();
  const now = new Date();
  const assetId = randomUUID() as AssetId;
  run.start(now);
  run.applyPlans([{ title: null, plan: null }], 'fail_run', now);
  run.beginSlotRender(0, now);
  run.deliverSlot(0, assetId, now);
  run.finalize(now);
  await db.execute(sql`insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type)
        values (${assetId}, ${owner}, 'image', 'generation', 'output', ${`assets/${owner}/${assetId}.png`}, 'image/png')`);
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
}
async function insertFailedRun(): Promise<void> {
  const run = baseRun();
  run.start(new Date());
  run.fail('planning_failed', new Date());
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@successful-run-count.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('successfulRunCount', () => {
  it('counts only runs that finished completed', async () => {
    await insertCompletedRun();
    await insertCompletedRun();
    await insertFailedRun();
    expect(await successfulRunCount(owner)).toBe(2);
  });
  it('returns 0 for an account with no runs', async () => {
    expect(await successfulRunCount(randomUUID() as UserId)).toBe(0);
  });
});
