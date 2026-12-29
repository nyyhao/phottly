import { eq } from 'drizzle-orm';
import type { Clock } from '@/server/kernel/application/ports';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { ModeSettingsRepository, ProviderSettingsRepository } from '../../application/ports';
import { MODE_AVAILABILITIES, type ModeAvailability } from '../../domain/modes/availability';
import { modeSettings, providerSettings } from './schema';
export const SETTINGS_CACHE_TTL_MS = 15000;
type SettingsCacheOptions = {
  readonly clock: Clock;
  readonly ttlMs?: number;
};
export function createModeSettingsRepository(db: Database): ModeSettingsRepository {
  return {
    async overrides() {
      const rows = await db.select().from(modeSettings);
      return new Map(
        rows.flatMap((row) => (isAvailability(row.availability) ? [[row.mode, row.availability] as const] : [])),
      );
    },
    async setAvailability(mode, availability, by) {
      if (availability === null) {
        await db.delete(modeSettings).where(eq(modeSettings.mode, mode));
      } else {
        await db
          .insert(modeSettings)
          .values({ mode, availability, updatedBy: by })
          .onConflictDoUpdate({ target: modeSettings.mode, set: { availability, updatedBy: by } });
      }
    },
  };
}
export function createProviderSettingsRepository(
  db: Database,
  options: SettingsCacheOptions,
): ProviderSettingsRepository {
  const cache = createCache(options, async () => {
    const rows = await db.select().from(providerSettings);
    return rows.map(({ provider, enabled, priority }) => ({ provider, enabled, priority }));
  });
  return {
    routing: cache.read,
    async replaceRouting(routing, by) {
      await db.transaction(async (tx) => {
        await tx.delete(providerSettings);
        if (routing.length > 0) {
          await tx.insert(providerSettings).values(routing.map((setting) => ({ ...setting, updatedBy: by })));
        }
      });
      cache.clear();
    },
  };
}
function isAvailability(value: string): value is ModeAvailability {
  return (MODE_AVAILABILITIES as readonly string[]).includes(value);
}
function createCache<Value>(options: SettingsCacheOptions, load: () => Promise<Value>) {
  const ttlMs = options.ttlMs ?? SETTINGS_CACHE_TTL_MS;
  let entry: {
    readonly value: Promise<Value>;
    readonly at: number;
  } | null = null;
  return {
    read(): Promise<Value> {
      const now = options.clock.now().getTime();
      if (!entry || now - entry.at > ttlMs) {
        const value = load();
        entry = { value, at: now };
        value.catch(() => {
          if (entry?.value === value) entry = null;
        });
      }
      return entry.value;
    },
    clear(): void {
      entry = null;
    },
  };
}
