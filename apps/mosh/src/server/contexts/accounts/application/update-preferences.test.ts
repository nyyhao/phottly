import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { DEFAULT_PREFERENCES } from '../domain/preferences';
import { makeUpdatePreferences } from './update-preferences';
import { inMemoryPreferences } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
describe('updatePreferences', () => {
  it('merges a patch onto the defaults for a fresh account', async () => {
    const preferences = inMemoryPreferences();
    const updatePreferences = makeUpdatePreferences({ uow: immediateUnitOfWork(), preferences });
    const result = await updatePreferences(ownerActor, { haptics: false });
    expect(result).toEqual({ ...DEFAULT_PREFERENCES, haptics: false });
    await expect(preferences.get(owner)).resolves.toMatchObject({ haptics: false, reduceMotion: false });
  });
  it('merges a second patch onto what is already stored, not the defaults', async () => {
    const preferences = inMemoryPreferences();
    const updatePreferences = makeUpdatePreferences({ uow: immediateUnitOfWork(), preferences });
    await updatePreferences(ownerActor, { haptics: false });
    const result = await updatePreferences(ownerActor, { reduceMotion: true });
    expect(result).toMatchObject({ haptics: false, reduceMotion: true });
  });
  it('refuses a system actor', async () => {
    const updatePreferences = makeUpdatePreferences({
      uow: immediateUnitOfWork(),
      preferences: inMemoryPreferences(),
    });
    await expect(updatePreferences({ kind: 'system', name: 'worker' }, {})).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
