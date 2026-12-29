import { describe, expect, it } from 'vitest';
import { ageOn, isBlockedByAge, MINIMUM_AGE, meetsMinimumAge, parseBirthDate } from './age';
describe('parseBirthDate', () => {
  it('accepts an ISO date', () => {
    expect(parseBirthDate('1998-04-02')).toBe('1998-04-02');
  });
  it('rejects anything else', () => {
    expect(parseBirthDate('02/04/1998')).toBeNull();
    expect(parseBirthDate('1998-13-02')).toBeNull();
    expect(parseBirthDate('')).toBeNull();
    expect(parseBirthDate(null)).toBeNull();
    expect(parseBirthDate(19980402 as unknown as string)).toBeNull();
  });
  it('rejects a date in the future or before 1900, matching the table constraint', () => {
    expect(parseBirthDate('2999-01-01')).toBeNull();
    expect(parseBirthDate('1890-01-01')).toBeNull();
  });
});
describe('ageOn', () => {
  it('counts a birthday that has passed this year', () => {
    expect(ageOn('2000-01-01', new Date('2026-08-27T00:00:00Z'))).toBe(26);
  });
  it('does not count a birthday still to come this year', () => {
    expect(ageOn('2000-12-31', new Date('2026-08-27T00:00:00Z'))).toBe(25);
  });
  it('counts the birthday itself', () => {
    expect(ageOn('2008-08-27', new Date('2026-08-27T00:00:00Z'))).toBe(18);
  });
});
describe('meetsMinimumAge', () => {
  it('is 18', () => {
    expect(MINIMUM_AGE).toBe(18);
  });
  it('passes exactly on the eighteenth birthday', () => {
    expect(meetsMinimumAge('2008-08-27', new Date('2026-08-27T00:00:00Z'))).toBe(true);
  });
  it('fails the day before', () => {
    expect(meetsMinimumAge('2008-08-28', new Date('2026-08-27T00:00:00Z'))).toBe(false);
  });
});
describe('isBlockedByAge', () => {
  it('does not block an account with no recorded date — it gets asked, not locked out', () => {
    expect(isBlockedByAge(null, new Date('2026-08-27T00:00:00Z'))).toBe(false);
  });
  it('blocks an account whose recorded date is under 18', () => {
    expect(isBlockedByAge('2010-01-01', new Date('2026-08-27T00:00:00Z'))).toBe(true);
  });
  it('lets an adult through', () => {
    expect(isBlockedByAge('1998-04-02', new Date('2026-08-27T00:00:00Z'))).toBe(false);
  });
});
