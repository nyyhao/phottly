import { describe, expect, it } from 'vitest';
import { normalizeEmail } from './identity-normalization';
describe('normalizeEmail', () => {
  it('lowercases the address', () => {
    expect(normalizeEmail('Person@Example.com')).toBe('person@example.com');
  });
  it('strips a +tag from the local part', () => {
    expect(normalizeEmail('person+spam@example.com')).toBe('person@example.com');
  });
  it('folds dots in the local part for gmail.com', () => {
    expect(normalizeEmail('p.e.r.son@gmail.com')).toBe('person@gmail.com');
  });
  it('folds dots for googlemail.com too', () => {
    expect(normalizeEmail('p.erson@googlemail.com')).toBe('person@googlemail.com');
  });
  it('does not fold dots for a non-gmail domain', () => {
    expect(normalizeEmail('p.erson@example.com')).toBe('p.erson@example.com');
  });
  it('combines +tag stripping and dot folding for gmail', () => {
    expect(normalizeEmail('P.Erson+promo@gmail.com')).toBe('person@gmail.com');
  });
  it('is idempotent', () => {
    const once = normalizeEmail('P.Erson+promo@gmail.com');
    expect(normalizeEmail(once)).toBe(once);
  });
});
