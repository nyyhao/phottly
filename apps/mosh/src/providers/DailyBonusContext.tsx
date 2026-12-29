'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { claimDailyStreakResponse, streakSummaryResponse } from '@/contracts/rewards';
import { useAppUser } from '@/providers/AppUserContext';
import { apiClient, paths } from '@/features/api';
type DailyBonusStatus = {
  eligible: boolean;
  currentStreak: number;
  longestStreak: number;
  lastClaimDate: string | null;
  nextReward: number;
  totalBonusCredits: number;
  claimedToday: boolean;
  canClaimToday: boolean;
};
type DailyBonusContextValue = {
  status: DailyBonusStatus | null;
  isOpen: boolean;
  isClaiming: boolean;
  justClaimedAmount: number | null;
  openDailyBonus: () => void;
  closeDailyBonus: () => void;
  claim: () => Promise<void>;
  refresh: () => Promise<void>;
};
const DailyBonusContext = createContext<DailyBonusContextValue | null>(null);
export function DailyBonusProvider({ children }: { children: ReactNode }) {
  const { setCredits } = useAppUser();
  const [status, setStatus] = useState<DailyBonusStatus | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [justClaimedAmount, setJustClaimedAmount] = useState<number | null>(null);
  const refresh = useCallback(async () => {
    try {
      const data = await apiClient.request({
        method: 'GET',
        path: paths.rewardsStreak(),
        response: streakSummaryResponse,
      });
      setStatus({
        eligible: data.eligible,
        currentStreak: data.currentStreak,
        longestStreak: data.longestStreak,
        lastClaimDate: data.lastClaimedOn,
        nextReward: data.nextRewardCredits,
        totalBonusCredits: data.totalEarnedCredits,
        claimedToday: data.claimedToday,
        canClaimToday: data.canClaimToday,
      });
    } catch {}
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const openDailyBonus = useCallback(() => {
    setJustClaimedAmount(null);
    setIsOpen(true);
    void refresh();
  }, [refresh]);
  const closeDailyBonus = useCallback(() => {
    setIsOpen(false);
    setJustClaimedAmount(null);
  }, []);
  const claim = useCallback(async () => {
    if (isClaiming) return;
    setIsClaiming(true);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.rewardsStreakClaims(),
        response: claimDailyStreakResponse,
      });
      setCredits(data.balance);
      const creditsAwarded = data.creditsAwarded;
      const currentStreak = data.currentStreak;
      setJustClaimedAmount(creditsAwarded);
      setStatus((current) =>
        current
          ? {
              ...current,
              currentStreak,
              longestStreak: Math.max(current.longestStreak, currentStreak),
              totalBonusCredits: current.totalBonusCredits + creditsAwarded,
              claimedToday: true,
              canClaimToday: false,
            }
          : current,
      );
    } catch {
    } finally {
      setIsClaiming(false);
    }
  }, [isClaiming, setCredits]);
  const value = useMemo(
    () => ({
      status,
      isOpen,
      isClaiming,
      justClaimedAmount,
      openDailyBonus,
      closeDailyBonus,
      claim,
      refresh,
    }),
    [status, isOpen, isClaiming, justClaimedAmount, openDailyBonus, closeDailyBonus, claim, refresh],
  );
  return <DailyBonusContext.Provider value={value}>{children}</DailyBonusContext.Provider>;
}
export function useDailyBonus() {
  const context = useContext(DailyBonusContext);
  if (!context) {
    throw new Error('useDailyBonus must be used within DailyBonusProvider');
  }
  return context;
}
