import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRunRepository } from './run-repository';
import { createRunsCleanup } from './runs-cleanup';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const persona = randomUUID() as PersonaId;
const runsCleanup = createRunsCleanup(db);
const uow = createUnitOfWork(db);
async function insertRun(overrides: Partial<NewGenerationRun> = {}): Promise<RunId> {
  const run = GenerationRun.create(
    {
      id: randomUUID() as RunId,
      ownerId: owner,
      mode: 'posts',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: persona,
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
  await uow.run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
async function runExists(id: RunId): Promise<boolean> {
  const result = await db.execute<{
    id: string;
  }>(sql`select id from generation.runs where id = ${id}`);
  return result.rows.length > 0;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@runs-cleanup.example`}, '{"provider":"google"}')`,
  );
  const assetId = randomUUID();
  await db.execute(sql`insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type)
        values (${assetId}, ${owner}, 'image', 'upload', 'face', ${`assets/${owner}/${assetId}.png`}, 'image/png')`);
  await db.execute(
    sql`insert into personas.personas (id, user_id, name, anchor_asset_id, origin) values (${persona}, ${owner}, 'A', ${assetId}, 'upload')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('runsCleanup', () => {
  it('deletes every studio run about the persona, and leaves other surfaces alone', async () => {
    const mine = await insertRun();
    const otherSurface = await insertRun({ surface: 'ugc', mode: 'ugc_reaction' });
    await uow.run((tx) => runsCleanup(tx, owner, persona));
    expect(await runExists(mine)).toBe(false);
    expect(await runExists(otherSurface)).toBe(true);
  });
});
