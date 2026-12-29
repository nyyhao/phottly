import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRecentPlans } from './recent-plans';
import { createRunRepository } from './run-repository';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const recentPlans = createRecentPlans(db);
async function deliveredRun(title: string, overrides: Partial<NewGenerationRun> = {}): Promise<RunId> {
  const run = GenerationRun.create(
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
  const now = new Date();
  const assetId = randomUUID() as AssetId;
  run.start(now);
  run.applyPlans([{ title, plan: { scene: title } }], 'fail_run', now);
  run.beginSlotRender(0, now);
  run.deliverSlot(0, assetId, now);
  run.finalize(now);
  await db.execute(sql`insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type)
        values (${assetId}, ${owner}, 'image', 'generation', 'output', ${`assets/${owner}/${assetId}.png`}, 'image/png')`);
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@recent-plans.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('recentPlans', () => {
  it('returns delivered plans newest first, limited', async () => {
    await deliveredRun('sunrise');
    await deliveredRun('midday');
    await deliveredRun('sunset');
    const plans = await recentPlans(owner, 'posts', 2);
    expect(plans.map((plan) => plan.title)).toEqual(['sunset', 'midday']);
    expect(plans[0]?.plan).toEqual({ scene: 'sunset' });
  });
  it('never returns another mode’s plans', async () => {
    await deliveredRun('selfie-plan', { mode: 'selfies', renderModel: 'nano-banana-2' });
    const plans = await recentPlans(owner, 'posts', 10);
    expect(plans.every((plan) => plan.title !== 'selfie-plan')).toBe(true);
  });
});
