import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createBlockedIdentity } from '../domain/blocked-identity';
import { createEvidence } from '../domain/evidence';
import { makePurgeExpiredHolds } from './purge-expired-holds';
import { inMemoryBlockedIdentities, inMemoryEvidence } from './testing/fakes';
const userId = 'user-1' as UserId;
function build() {
  const evidence = inMemoryEvidence();
  const blockedIdentities = inMemoryBlockedIdentities();
  const clock = fixedClock('2027-01-01T00:00:00Z');
  return {
    evidence,
    blockedIdentities,
    purge: makePurgeExpiredHolds({ uow: immediateUnitOfWork(), evidence, blockedIdentities, clock }),
    clock,
  };
}
describe('purgeExpiredHolds', () => {
  it('deletes evidence past its hold expiry', async () => {
    const { evidence, purge, clock } = build();
    await evidence.insert(
      {} as never,
      createEvidence({
        id: 'e1',
        subjectUserId: userId,
        emailHmac: 'h',
        email: null,
        severity: 'high',
        reason: 'x',
        category: 'account_enforcement',
        promptExcerpt: null,
        matchedTerms: null,
        evidence: {},
        holdBasis: 'ban_evasion',
        holdExpiresAt: new Date(clock.now().getTime() - 1000),
        reviewDueAt: new Date(clock.now().getTime() - 2000),
        capturedAt: new Date(clock.now().getTime() - 3000),
        capturedReason: 'account_deletion',
      }),
    );
    const result = await purge();
    expect(result.purgedEvidence).toBe(1);
    expect(evidence.all()).toHaveLength(0);
  });
  it('keeps evidence whose hold has not expired', async () => {
    const { evidence, purge, clock } = build();
    await evidence.insert(
      {} as never,
      createEvidence({
        id: 'e1',
        subjectUserId: userId,
        emailHmac: 'h',
        email: null,
        severity: 'high',
        reason: 'x',
        category: 'account_enforcement',
        promptExcerpt: null,
        matchedTerms: null,
        evidence: {},
        holdBasis: 'ban_evasion',
        holdExpiresAt: new Date(clock.now().getTime() + 86400000),
        reviewDueAt: new Date(clock.now().getTime() + 1000),
        capturedAt: new Date(clock.now().getTime() - 1000),
        capturedReason: 'account_deletion',
      }),
    );
    const result = await purge();
    expect(result.purgedEvidence).toBe(0);
    expect(evidence.all()).toHaveLength(1);
  });
  it('lifts an expired non-permanent identity block', async () => {
    const { blockedIdentities, purge, clock } = build();
    await blockedIdentities.upsert(
      {} as never,
      createBlockedIdentity({
        id: 'b1',
        kind: 'email',
        identityHmac: 'h',
        reason: 'x',
        severity: 'high',
        permanent: false,
        expiresAt: new Date(clock.now().getTime() - 1000),
        originUserId: userId,
        evidenceId: null,
        createdAt: new Date(clock.now().getTime() - 86400000),
      }),
    );
    const result = await purge();
    expect(result.liftedBlocks).toBe(1);
    expect(blockedIdentities.all()[0]?.liftedAt).not.toBeNull();
  });
  it('never lifts a permanent block', async () => {
    const { blockedIdentities, purge, clock } = build();
    await blockedIdentities.upsert(
      {} as never,
      createBlockedIdentity({
        id: 'b1',
        kind: 'email',
        identityHmac: 'h',
        reason: 'x',
        severity: 'high',
        permanent: true,
        expiresAt: null,
        originUserId: userId,
        evidenceId: null,
        createdAt: new Date(clock.now().getTime() - 86400000),
      }),
    );
    const result = await purge();
    expect(result.liftedBlocks).toBe(0);
    expect(blockedIdentities.all()[0]?.liftedAt).toBeNull();
  });
});
