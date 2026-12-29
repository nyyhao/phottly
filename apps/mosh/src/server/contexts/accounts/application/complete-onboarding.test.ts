import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeCompleteOnboarding } from './complete-onboarding';
import { inMemoryProfiles } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('completeOnboarding', () => {
  it('marks the account onboarded now', async () => {
    const profiles = inMemoryProfiles();
    const completeOnboarding = makeCompleteOnboarding({ uow: immediateUnitOfWork(), profiles, clock });
    const onboardedAt = await completeOnboarding(ownerActor);
    expect(onboardedAt).toEqual(clock.now());
    await expect(profiles.get(owner)).resolves.toMatchObject({ onboardedAt: clock.now() });
  });
  it('is idempotent: a second call keeps the original timestamp', async () => {
    const profiles = inMemoryProfiles();
    const completeOnboarding = makeCompleteOnboarding({ uow: immediateUnitOfWork(), profiles, clock });
    const first = await completeOnboarding(ownerActor);
    clock.advance(60000);
    const second = await completeOnboarding(ownerActor);
    expect(second).toEqual(first);
  });
  it('refuses a system actor', async () => {
    const completeOnboarding = makeCompleteOnboarding({
      uow: immediateUnitOfWork(),
      profiles: inMemoryProfiles(),
      clock,
    });
    await expect(completeOnboarding({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
