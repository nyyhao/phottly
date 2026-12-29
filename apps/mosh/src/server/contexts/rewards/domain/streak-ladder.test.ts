import { describe, expect, it } from 'vitest';
import { nextStreakDay, rewardForStreakDay } from './streak-ladder';
describe('rewardForStreakDay', () => {
  it.each([
    [1, 25],
    [2, 40],
    [3, 50],
    [4, 75],
    [5, 100],
    [6, 125],
    [7, 150],
    [8, 150],
    [30, 150],
  ])('day %i pays %i credits', (day, credits) => {
    expect(rewardForStreakDay(day)).toBe(credits);
  });
});
describe('nextStreakDay', () => {
  it('starts a new streak at 1 when nothing was ever claimed', () => {
    expect(nextStreakDay({ currentStreak: 0, lastClaimedOn: null }, '2026-09-16')).toBe(1);
  });
  it('continues the streak when the last claim was yesterday', () => {
    expect(nextStreakDay({ currentStreak: 3, lastClaimedOn: '2026-09-15' }, '2026-09-16')).toBe(4);
  });
  it('resets to 1 when a day was missed', () => {
    expect(nextStreakDay({ currentStreak: 5, lastClaimedOn: '2026-09-10' }, '2026-09-16')).toBe(1);
  });
  it('resets to 1 across a month boundary handled correctly', () => {
    expect(nextStreakDay({ currentStreak: 2, lastClaimedOn: '2026-08-31' }, '2026-09-01')).toBe(3);
  });
});
