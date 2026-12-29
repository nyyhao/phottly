import { describe, expect, it } from 'vitest';
import { computeExpiresAt, retentionDays } from './retention';
describe('retentionDays', () => {
  it('is a flat 365 days for every purpose and origin today', () => {
    expect(retentionDays('face', 'upload')).toBe(365);
    expect(retentionDays('output', 'generation')).toBe(365);
    expect(retentionDays('reference', 'generation')).toBe(365);
  });
});
describe('computeExpiresAt', () => {
  it('adds the retention window to the written-at time', () => {
    const writtenAt = new Date('2026-09-16T00:00:00Z');
    expect(computeExpiresAt('face', 'upload', writtenAt)).toEqual(new Date('2027-09-16T00:00:00Z'));
  });
});
