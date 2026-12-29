import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { modeSettings, providerSettings } from './schema';
import { createModeSettingsRepository, createProviderSettingsRepository } from './settings-repositories';
const { db, close } = connectTestDatabase();
afterAll(() => close());
const admin = randomUUID() as UserId;
beforeEach(async () => {
  await db.delete(modeSettings);
  await db.delete(providerSettings);
});
describe('mode settings', () => {
  it('saves, reads back and clears an override', async () => {
    const repository = createModeSettingsRepository(db);
    await repository.setAvailability('selfies', 'disabled', admin);
    expect(await repository.overrides()).toEqual(new Map([['selfies', 'disabled']]));
    await repository.setAvailability('selfies', 'admin_only', admin);
    expect(await repository.overrides()).toEqual(new Map([['selfies', 'admin_only']]));
    await repository.setAvailability('selfies', null, admin);
    expect(await repository.overrides()).toEqual(new Map());
  });
});
describe('provider settings', () => {
  it("serves another process's change once the cache window passes", async () => {
    const clock = fixedClock('2026-09-23T12:00:00Z');
    const reader = createProviderSettingsRepository(db, { clock, ttlMs: 1000 });
    const writer = createProviderSettingsRepository(db, { clock });
    const routing = [{ provider: 'kie' as const, enabled: false, priority: 0 }];
    expect(await reader.routing()).toEqual([]);
    await writer.replaceRouting(routing, admin);
    expect(await reader.routing()).toEqual([]);
    clock.advance(1001);
    expect(await reader.routing()).toEqual(routing);
  });
  it('replaces the whole routing at once', async () => {
    const repository = createProviderSettingsRepository(db, { clock: fixedClock('2026-09-23T12:00:00Z') });
    await repository.replaceRouting(
      [
        { provider: 'kie', enabled: true, priority: 0 },
        { provider: 'poyo', enabled: false, priority: 1 },
      ],
      admin,
    );
    await repository.replaceRouting([{ provider: 'poyo', enabled: true, priority: 0 }], admin);
    expect(await repository.routing()).toEqual([{ provider: 'poyo', enabled: true, priority: 0 }]);
  });
});
