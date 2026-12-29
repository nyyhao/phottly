const REWARD_LADDER: readonly number[] = [25, 40, 50, 75, 100, 125, 150];
export function rewardForStreakDay(streakDay: number): number {
  const index = Math.min(streakDay, REWARD_LADDER.length) - 1;
  return REWARD_LADDER[Math.max(0, index)]!;
}
export type StreakState = {
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly lastClaimedOn: string | null;
};
export function nextStreakDay(state: Pick<StreakState, 'currentStreak' | 'lastClaimedOn'>, today: string): number {
  if (state.lastClaimedOn === null || !isYesterday(state.lastClaimedOn, today)) return 1;
  return state.currentStreak + 1;
}
function isYesterday(candidate: string, today: string): boolean {
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return candidate === yesterday.toISOString().slice(0, 10);
}
