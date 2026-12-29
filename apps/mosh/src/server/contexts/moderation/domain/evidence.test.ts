import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createEvidence } from './evidence';
const base = {
  id: 'e1',
  subjectUserId: 'user-1' as UserId,
  emailHmac: 'hmac',
  email: null,
  severity: 'high',
  reason: 'x',
  category: 'account_enforcement',
  promptExcerpt: null,
  matchedTerms: null,
  evidence: {},
  holdBasis: 'ban_evasion' as const,
  capturedAt: new Date('2026-01-01T00:00:00Z'),
  capturedReason: 'account_deletion',
};
describe('createEvidence', () => {
  it('accepts a well-formed hold window', () => {
    const evidence = createEvidence({
      ...base,
      holdExpiresAt: new Date('2027-01-01T00:00:00Z'),
      reviewDueAt: new Date('2026-04-01T00:00:00Z'),
    });
    expect(evidence.releasedAt).toBeNull();
  });
  it('refuses an expiry at or before capture', () => {
    expect(() =>
      createEvidence({ ...base, holdExpiresAt: base.capturedAt, reviewDueAt: base.capturedAt }),
    ).toThrow(/held past/);
  });
  it('refuses a review date after the expiry', () => {
    expect(() =>
      createEvidence({
        ...base,
        holdExpiresAt: new Date('2026-04-01T00:00:00Z'),
        reviewDueAt: new Date('2027-01-01T00:00:00Z'),
      }),
    ).toThrow(/review date/);
  });
});
