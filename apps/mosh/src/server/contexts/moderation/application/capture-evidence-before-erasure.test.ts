import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { createSuspension } from '../domain/suspension';
import { makeCaptureEvidenceBeforeErasure } from './capture-evidence-before-erasure';
import { hashIdentity } from './identity-hash';
import { inMemoryBlockedIdentities, inMemoryEvents, inMemoryEvidence, inMemorySuspensions } from './testing/fakes';
const userId = 'user-1' as UserId;
const secret = 'test-secret';
function build() {
  const suspensions = inMemorySuspensions();
  const events = inMemoryEvents();
  const evidence = inMemoryEvidence();
  const blockedIdentities = inMemoryBlockedIdentities();
  const clock = fixedClock('2026-06-01T00:00:00Z');
  return {
    suspensions,
    events,
    evidence,
    blockedIdentities,
    clock,
    captureEvidence: makeCaptureEvidenceBeforeErasure({
      uow: immediateUnitOfWork(),
      suspensions,
      events,
      evidence,
      blockedIdentities,
      clock,
      ids: sequentialIds(),
      hmacSecret: secret,
    }),
  };
}
describe('captureEvidenceBeforeErasure', () => {
  it('returns null for an account with no enforcement history', async () => {
    const { captureEvidence } = build();
    await expect(captureEvidence({ userId, email: 'clean@example.com' })).resolves.toBeNull();
  });
  it('captures evidence and a permanent identity block for a zero-tolerance category', async () => {
    const { events, evidence, captureEvidence, blockedIdentities, clock } = build();
    await events.insert({} as never, {
      id: 'e1',
      subjectUserId: userId,
      source: 'prompt',
      category: 'restricted-subject',
      severity: 'critical',
      action: 'blocked',
      reason: 'x',
      matchedTerms: null,
      promptExcerpt: null,
      runId: null,
      detail: null,
      notifiedAt: null,
      createdAt: clock.now(),
    });
    const result = await captureEvidence({ userId, email: 'bad@example.com' });
    expect(result?.blockedIdentity).toBe(true);
    const [storedEvidence] = evidence.all();
    expect(storedEvidence?.holdBasis).toBe('legal_obligation');
    expect(storedEvidence?.email).toBe('bad@example.com');
    const [block] = blockedIdentities.all();
    expect(block?.permanent).toBe(true);
    expect(block?.identityHmac).toBe(hashIdentity(secret, 'email', 'bad@example.com'));
    expect(block?.evidenceId).toBe(storedEvidence?.id);
  });
  it('captures a bounded hold for an active suspension with no serious history', async () => {
    const { suspensions, captureEvidence, clock } = build();
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'temporary',
        reason: 'x',
        promptExcerpt: null,
        startsAt: clock.now(),
        endsAt: new Date(clock.now().getTime() + 86400000),
        createdBy: null,
      }),
    );
    const result = await captureEvidence({ userId, email: null });
    expect(result).not.toBeNull();
    expect(result?.blockedIdentity).toBe(false);
  });
  it('hashes the user id as the email HMAC, and raises no identity block, when there is no email on file', async () => {
    const { suspensions, evidence, blockedIdentities, captureEvidence, clock } = build();
    await suspensions.insert(
      {} as never,
      createSuspension({
        id: 's1',
        userId,
        kind: 'permanent',
        reason: 'x',
        promptExcerpt: null,
        startsAt: clock.now(),
        endsAt: null,
        createdBy: null,
      }),
    );
    const result = await captureEvidence({ userId, email: null });
    expect(result?.blockedIdentity).toBe(false);
    expect(blockedIdentities.all()).toHaveLength(0);
    const [storedEvidence] = evidence.all();
    expect(storedEvidence?.emailHmac).toBe(hashIdentity(secret, 'email', userId));
    expect(storedEvidence?.email).toBeNull();
  });
});
