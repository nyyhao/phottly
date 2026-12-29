import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashDisposableDomain } from './disposable-domain-hash';
describe('hashDisposableDomain', () => {
  it("matches the database trigger's sha256(lower(domain)) hex encoding", () => {
    const expected = createHash('sha256').update('mailinator.com', 'utf8').digest('hex');
    expect(hashDisposableDomain('mailinator.com')).toBe(expected);
  });
  it('is case-insensitive, like the trigger (which hashes an already lower-cased domain)', () => {
    expect(hashDisposableDomain('Mailinator.COM')).toBe(hashDisposableDomain('mailinator.com'));
  });
  it('trims surrounding whitespace', () => {
    expect(hashDisposableDomain('  mailinator.com  ')).toBe(hashDisposableDomain('mailinator.com'));
  });
});
