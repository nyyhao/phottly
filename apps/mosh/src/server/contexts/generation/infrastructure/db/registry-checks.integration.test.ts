import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { MODEL_KEYS } from '../../domain/models/model-keys';
import { MODE_KEYS } from '../../domain/modes/mode-keys';
const { db, close } = connectTestDatabase();
const userId = randomUUID();
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${userId}, ${`${userId}@checks.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${userId}`);
  await close();
});
function insertRun(mode: string, renderModel: string | null) {
  return db.execute(sql`
    insert into generation.runs (id, user_id, mode, mode_version, surface, origin, input, render_model, status,
                                 requested_outputs, charged_credits, planning_fee_credits, per_output_credits)
    values (${randomUUID()}, ${userId}, ${mode}, 1, 'studio', 'web', '{}', ${renderModel}, 'queued', 1, 0, 0, 0)
  `);
}
describe('registry checks on generation.runs', () => {
  it('accepts every registered mode and model, and no model', async () => {
    for (const mode of MODE_KEYS) await expect(insertRun(mode, null)).resolves.toBeDefined();
    for (const model of MODEL_KEYS) await expect(insertRun('posts', model)).resolves.toBeDefined();
  });
  it('refuses unknown keys', async () => {
    await expect(insertRun('photoshoot', null)).rejects.toMatchObject({
      cause: { constraint: 'runs_mode_known' },
    });
    await expect(insertRun('posts', 'flux-schnell')).rejects.toMatchObject({
      cause: { constraint: 'runs_render_model_known' },
    });
  });
});
