import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeEnsureAccount } from './ensure-account';
import { inMemoryProfiles } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
describe('ensureAccount', () => {
  it('creates a profile with defaults for a fresh account', async () => {
    const profiles = inMemoryProfiles();
    const ensureAccount = makeEnsureAccount({ uow: immediateUnitOfWork(), profiles });
    await ensureAccount(owner);
    await expect(profiles.get(owner)).resolves.toMatchObject({
      userId: owner,
      audience: 'unset',
      onboardedAt: null,
    });
  });
  it('is a no-op for an account that already has a row', async () => {
    const profiles = inMemoryProfiles();
    const ensureAccount = makeEnsureAccount({ uow: immediateUnitOfWork(), profiles });
    await ensureAccount(owner);
    const first = await profiles.get(owner);
    await ensureAccount(owner);
    await expect(profiles.get(owner)).resolves.toEqual(first);
  });
});
