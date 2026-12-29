import { describe, expect, it } from 'vitest';
import { createBlockedIdentity, isBlockActive } from './blocked-identity';
const base = {
  id: 'b1',
  kind: 'email' as const,
  identityHmac: 'hmac',
  reason: 'x',
  severity: 'high' as const,
  originUserId: null,
  evidenceId: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};
describe('createBlockedIdentity', () => {
  it('accepts a permanent block with no expiry', () => {
    const block = createBlockedIdentity({ ...base, permanent: true, expiresAt: null });
    expect(block.liftedAt).toBeNull();
  });
  it('accepts a non-permanent block with an expiry', () => {
    const block = createBlockedIdentity({
      ...base,
      permanent: false,
      expiresAt: new Date('2027-01-01T00:00:00Z'),
    });
    expect(block.expiresAt).not.toBeNull();
  });
  it('refuses a non-permanent block with no expiry', () => {
    expect(() => createBlockedIdentity({ ...base, permanent: false, expiresAt: null })).toThrow(/needs an expiry/);
  });
});
describe('isBlockActive', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  it('a permanent block is always active until lifted', () => {
    expect(isBlockActive({ liftedAt: null, permanent: true, expiresAt: null }, now)).toBe(true);
    expect(isBlockActive({ liftedAt: new Date(), permanent: true, expiresAt: null }, now)).toBe(false);
  });
  it('a non-permanent block expires', () => {
    expect(
      isBlockActive({ liftedAt: null, permanent: false, expiresAt: new Date('2026-07-01T00:00:00Z') }, now),
    ).toBe(true);
    expect(
      isBlockActive({ liftedAt: null, permanent: false, expiresAt: new Date('2026-05-01T00:00:00Z') }, now),
    ).toBe(false);
  });
});
