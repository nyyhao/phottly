import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeAssertNotBlocked } from './assert-not-blocked';
import { hashIdentity } from './identity-hash';
import { inMemoryBlockedIdentities, inMemorySuspensions } from './testing/fakes';
import { createSuspension } from '../domain/suspension';
import { createBlockedIdentity } from '../domain/blocked-identity';
const userId = 'user-1' as UserId;
const secret = 'test-secret';
function build() {
  const suspensions = inMemorySuspensions();
  const blockedIdentities = inMemoryBlockedIdentities();
  const clock = fixedClock('2026-06-01T00:00:00Z');
  const assertNotBlocked = makeAssertNotBlocked({ suspensions, blockedIdentities, clock, hmacSecret: secret });
  return { assertNotBlocked, suspensions, blockedIdentities, clock };
}
describe('assertNotBlocked', () => {
  it('resolves when the account has no suspension and no identity signals', async () => {
    const { assertNotBlocked } = build();
    await expect(assertNotBlocked(userId)).resolves.toBeUndefined();
  });
  it('throws with a statement when the account has an active suspension', async () => {
    const { assertNotBlocked, suspensions, clock } = build();
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'temporary',
        reason: 'Blocked prompt',
        promptExcerpt: null,
        startsAt: clock.now(),
        endsAt: new Date(clock.now().getTime() + 86400000),
        createdBy: null,
      }),
    );
    const error = await assertNotBlocked(userId).catch((e) => e);
    expect(error.code).toBe('moderation.suspended');
    expect(error.message).toContain('suspended');
    expect(error.details.permanent).toBe(false);
  });
  it('does not block once a suspension has been lifted', async () => {
    const { assertNotBlocked, suspensions, clock } = build();
    const suspension = createSuspension({
      id: 's1',
      userId,
      kind: 'permanent',
      reason: 'x',
      promptExcerpt: null,
      startsAt: clock.now(),
      endsAt: null,
      createdBy: null,
    });
    await suspensions.insert({} as never, suspension);
    await suspensions.liftActive({} as never, userId, clock.now(), null);
    await expect(assertNotBlocked(userId)).resolves.toBeUndefined();
  });
  it('does not block once a temporary suspension has ended', async () => {
    const { assertNotBlocked, suspensions, clock } = build();
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'temporary',
        reason: 'x',
        promptExcerpt: null,
        startsAt: new Date(clock.now().getTime() - 2 * 86400000),
        endsAt: new Date(clock.now().getTime() - 86400000),
        createdBy: null,
      }),
    );
    await expect(assertNotBlocked(userId)).resolves.toBeUndefined();
  });
  it('throws when the email matches an active ban-evasion block', async () => {
    const { assertNotBlocked, blockedIdentities, clock } = build();
    const email = 'evader@example.com';
    await blockedIdentities.upsert(
      {} as never,
      createBlockedIdentity({
        id: 'b1',
        kind: 'email',
        identityHmac: hashIdentity(secret, 'email', email),
        reason: 'Account terminated for policy violation.',
        severity: 'high',
        permanent: true,
        expiresAt: null,
        originUserId: 'other-user' as UserId,
        evidenceId: null,
        createdAt: clock.now(),
      }),
    );
    const error = await assertNotBlocked(userId, { email }).catch((e) => e);
    expect(error.code).toBe('moderation.identity_blocked');
  });
  it('does not block on a fingerprint that matches nothing', async () => {
    const { assertNotBlocked } = build();
    await expect(assertNotBlocked(userId, { fingerprint: 'abc' })).resolves.toBeUndefined();
  });
  it('an active suspension takes priority over an identity block check (never reached)', async () => {
    const { assertNotBlocked, suspensions, blockedIdentities, clock } = build();
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'permanent',
        reason: 'Zero tolerance',
        promptExcerpt: null,
        startsAt: clock.now(),
        endsAt: null,
        createdBy: null,
      }),
    );
    const error = await assertNotBlocked(userId, { email: 'x@example.com' }).catch((e) => e);
    expect(error.code).toBe('moderation.suspended');
    expect(blockedIdentities.all()).toHaveLength(0);
  });
});
