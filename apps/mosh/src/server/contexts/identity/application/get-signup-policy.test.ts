import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeGetSignupPolicy } from './get-signup-policy';
import { inMemorySignupPolicy } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('getSignupPolicy', () => {
  it('refuses a non-admin actor', async () => {
    const getSignupPolicy = makeGetSignupPolicy({ signupPolicy: inMemorySignupPolicy() });
    await expect(getSignupPolicy(member)).rejects.toMatchObject({ code: 'identity.admin_only' });
  });
  it('returns the policy for an admin', async () => {
    const getSignupPolicy = makeGetSignupPolicy({ signupPolicy: inMemorySignupPolicy(true) });
    expect(await getSignupPolicy(admin)).toMatchObject({ emailSignupEnabled: true });
  });
});
