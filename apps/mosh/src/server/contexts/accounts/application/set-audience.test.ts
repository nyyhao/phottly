import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeSetAudience } from './set-audience';
import { inMemoryProfiles } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('setAudience', () => {
  it('sets the audience and when it was set', async () => {
    const profiles = inMemoryProfiles();
    const setAudience = makeSetAudience({ uow: immediateUnitOfWork(), profiles, clock });
    await setAudience(ownerActor, { audience: 'woman' });
    await expect(profiles.get(owner)).resolves.toMatchObject({ audience: 'woman', audienceSetAt: clock.now() });
  });
  it('works even before the profile row exists (upserts)', async () => {
    const profiles = inMemoryProfiles();
    const setAudience = makeSetAudience({ uow: immediateUnitOfWork(), profiles, clock });
    await expect(profiles.get(owner)).resolves.toBeNull();
    await setAudience(ownerActor, { audience: 'couple' });
    await expect(profiles.get(owner)).resolves.toMatchObject({ audience: 'couple' });
  });
  it('refuses a system actor', async () => {
    const setAudience = makeSetAudience({ uow: immediateUnitOfWork(), profiles: inMemoryProfiles(), clock });
    await expect(setAudience({ kind: 'system', name: 'worker' }, { audience: 'man' })).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
