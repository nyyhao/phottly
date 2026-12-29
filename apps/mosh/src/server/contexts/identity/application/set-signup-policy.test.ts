import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeSetSignupPolicy } from './set-signup-policy';
import { inMemorySignupPolicy } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('setSignupPolicy', () => {
  it('refuses a non-admin actor', async () => {
    const setSignupPolicy = makeSetSignupPolicy({ signupPolicy: inMemorySignupPolicy() });
    await expect(setSignupPolicy(member, true)).rejects.toMatchObject({ code: 'identity.admin_only' });
  });
  it('updates the policy for an admin', async () => {
    const signupPolicy = inMemorySignupPolicy(false);
    const setSignupPolicy = makeSetSignupPolicy({ signupPolicy });
    const updated = await setSignupPolicy(admin, true);
    expect(updated.emailSignupEnabled).toBe(true);
    expect((await signupPolicy.get()).emailSignupEnabled).toBe(true);
  });
});
