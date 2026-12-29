import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generatePkcePair } from './pkce';
describe('generatePkcePair', () => {
  it('generates a verifier within RFC 7636 length bounds using only unreserved base64url characters', () => {
    const { verifier } = generatePkcePair();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9\-_]+$/);
  });
  it('derives the challenge as the base64url SHA-256 digest of the verifier', () => {
    const { verifier, challenge } = generatePkcePair();
    expect(challenge).toBe(createHash('sha256').update(verifier).digest('base64url'));
  });
  it('generates a different pair on every call', () => {
    const a = generatePkcePair();
    const b = generatePkcePair();
    expect(a.verifier).not.toBe(b.verifier);
    expect(a.challenge).not.toBe(b.challenge);
  });
});
