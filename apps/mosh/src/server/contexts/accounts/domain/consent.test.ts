import { AI_DATA_PROCESSING_CONSENT_VERSION, hasCurrentAiConsent } from '@/contracts/consent';
import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createConsentDecision, type ConsentRecord } from './consent';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
function record(overrides: Partial<ConsentRecord> = {}): Omit<ConsentRecord, 'id' | 'decidedAt'> & {
  id: string;
  decidedAt: Date;
} {
  return {
    id: 'c-1',
    userId: owner,
    kind: 'ai_data_processing',
    decision: 'granted',
    version: AI_DATA_PROCESSING_CONSENT_VERSION,
    providers: ['OpenAI'],
    dataCategories: ['photos/images'],
    source: 'ai_consent_prompt',
    decidedAt: new Date('2026-09-16T12:00:00Z'),
    ...overrides,
  };
}
describe('createConsentDecision', () => {
  it('builds a live decision', () => {
    expect(createConsentDecision(record())).toEqual(record());
  });
  it('rejects `backfill` as the source of a live decision', () => {
    expect(() => createConsentDecision(record({ source: 'backfill' }))).toThrow(/reserved for migrated data/);
  });
});
describe('hasCurrentAiConsent', () => {
  it('is false when there is no consent history at all', () => {
    expect(hasCurrentAiConsent(null)).toBe(false);
  });
  it('is true for a granted decision', () => {
    expect(hasCurrentAiConsent(createConsentDecision(record()))).toBe(true);
  });
  it('is false for a revoked decision', () => {
    expect(hasCurrentAiConsent(createConsentDecision(record({ decision: 'revoked' })))).toBe(false);
  });
});
