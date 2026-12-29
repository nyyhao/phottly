import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { GenerationRun, type NewGenerationRun } from '../../domain/run/generation-run';
import { createRunRepository } from './run-repository';
import { createStudioActivityQuery } from './studio-activity';
const { db, close } = connectTestDatabase();
const owner = randomUUID() as UserId;
const personaA = randomUUID() as PersonaId;
const personaB = randomUUID() as PersonaId;
const studioActivity = createStudioActivityQuery(db);
async function insertRun(createdAt: Date, overrides: Partial<NewGenerationRun> = {}): Promise<RunId> {
  const run = GenerationRun.create(
    {
      id: randomUUID() as RunId,
      ownerId: owner,
      mode: 'posts',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: personaA,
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
    createdAt,
  );
  await createUnitOfWork(db).run((tx) => createRunRepository(db).insert(tx, run));
  return run.id;
}
async function insertPersona(id: PersonaId): Promise<void> {
  const assetId = randomUUID();
  await db.execute(sql`insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type)
        values (${assetId}, ${owner}, 'image', 'upload', 'face', ${`assets/${owner}/${assetId}.png`}, 'image/png')`);
  await db.execute(
    sql`insert into personas.personas (id, user_id, name, anchor_asset_id, origin) values (${id}, ${owner}, 'A', ${assetId}, 'upload')`,
  );
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@studio-activity.example`}, '{"provider":"google"}')`,
  );
  await insertPersona(personaA);
  await insertPersona(personaB);
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('studioActivityQuery', () => {
  it("returns each persona's most recent studio run, and nothing for a persona with none", async () => {
    await insertRun(new Date('2026-01-01T00:00:00Z'));
    await insertRun(new Date('2026-01-05T00:00:00Z'));
    const activity = await studioActivity(owner, [personaA, personaB]);
    expect(activity.get(personaA)?.toISOString()).toBe('2026-01-05T00:00:00.000Z');
    expect(activity.has(personaB)).toBe(false);
  });
  it('ignores a run on another surface', async () => {
    await insertRun(new Date('2026-02-01T00:00:00Z'), {
      surface: 'ugc',
      mode: 'ugc_reaction',
      subjectPersonaId: personaB,
    });
    const activity = await studioActivity(owner, [personaB]);
    expect(activity.has(personaB)).toBe(false);
  });
  it('returns an empty map for no persona ids without querying', async () => {
    expect((await studioActivity(owner, [])).size).toBe(0);
  });
});
