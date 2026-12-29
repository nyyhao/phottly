import { describe, expect, it } from 'vitest';
import { mostSevere, type Violation } from './violation';
const violation = (overrides: Partial<Violation> = {}): Violation => ({
  category: 'host-policy',
  severity: 'medium',
  reason: 'x',
  matchedTerms: [],
  ...overrides,
});
describe('mostSevere', () => {
  it('is null for an empty list', () => {
    expect(mostSevere([])).toBeNull();
  });
  it('picks the only violation', () => {
    const only = violation();
    expect(mostSevere([only])).toBe(only);
  });
  it('picks the higher severity', () => {
    const low = violation({ severity: 'low' });
    const critical = violation({ severity: 'critical', category: 'restricted-subject' });
    expect(mostSevere([low, critical])).toBe(critical);
    expect(mostSevere([critical, low])).toBe(critical);
  });
  it('keeps the first one found on a tie', () => {
    const first = violation({ severity: 'high', reason: 'first' });
    const second = violation({ severity: 'high', reason: 'second' });
    expect(mostSevere([first, second])).toBe(first);
  });
});
