import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeExportAccountData } from './export-account-data';
import {
  fakeContributor,
  inMemoryAgeVerifications,
  inMemoryConsents,
  inMemoryPreferences,
  inMemoryProfiles,
  inMemoryTeaserClaims,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
describe('exportAccountData', () => {
  it("bundles this context's own facts with every contributor's section", async () => {
    const consents = inMemoryConsents();
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'terms',
      decision: 'granted',
      version: null,
      providers: [],
      dataCategories: [],
      source: 'signup_checkbox',
      decidedAt: clock.now(),
    });
    const exportAccountData = makeExportAccountData({
      profiles: inMemoryProfiles(),
      consents,
      ageVerifications: inMemoryAgeVerifications(),
      preferences: inMemoryPreferences(),
      teaserClaims: inMemoryTeaserClaims(),
      contributors: [fakeContributor('credits', { balance: 500 }), fakeContributor('generation', { runs: [] })],
      clock,
    });
    const document = await exportAccountData(ownerActor);
    expect(document.userId).toBe(owner);
    expect(document.exportedAt).toEqual(clock.now());
    expect(document.accounts.consents).toHaveLength(1);
    expect(document.other).toEqual({ credits: { balance: 500 }, generation: { runs: [] } });
  });
  it('fails the whole export when a contributor throws, rather than dropping its section silently', async () => {
    const exportAccountData = makeExportAccountData({
      profiles: inMemoryProfiles(),
      consents: inMemoryConsents(),
      ageVerifications: inMemoryAgeVerifications(),
      preferences: inMemoryPreferences(),
      teaserClaims: inMemoryTeaserClaims(),
      contributors: [
        {
          section: 'billing',
          collect: async () => {
            throw new Error('billing unavailable');
          },
        },
      ],
      clock,
    });
    await expect(exportAccountData(ownerActor)).rejects.toThrow('billing unavailable');
  });
  it('refuses a system actor', async () => {
    const exportAccountData = makeExportAccountData({
      profiles: inMemoryProfiles(),
      consents: inMemoryConsents(),
      ageVerifications: inMemoryAgeVerifications(),
      preferences: inMemoryPreferences(),
      teaserClaims: inMemoryTeaserClaims(),
      contributors: [],
      clock,
    });
    await expect(exportAccountData({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
