import { describe, expect, it } from 'vitest';
import { extractEmailDomain } from './email';
describe('extractEmailDomain', () => {
  it('lower-cases and returns the domain', () => {
    expect(extractEmailDomain('Person@Example.COM')).toBe('example.com');
  });
  it('trims surrounding whitespace', () => {
    expect(extractEmailDomain('  person@example.com  ')).toBe('example.com');
  });
  it('returns null for an email with no @', () => {
    expect(extractEmailDomain('not-an-email')).toBeNull();
  });
  it('returns null when the domain is empty', () => {
    expect(extractEmailDomain('person@')).toBeNull();
  });
});
