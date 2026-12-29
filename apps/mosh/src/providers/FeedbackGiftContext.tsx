'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  feedbackGiftStatusResponse,
  resetFeedbackGiftResponse,
  submitFeedbackGiftResponse,
} from '@/contracts/rewards';
import { useAppUser } from '@/providers/AppUserContext';
import { ApiError, apiClient, paths } from '@/features/api';
import {
  FEEDBACK_GIFT_CREDITS,
  FEEDBACK_GIFT_MIN_GENERATIONS,
  type FeedbackGiftStatus,
} from '@/components/dashboard/feedback-gift';
const DISMISS_KEY = 'phottly.feedbackGift.dismissedUntil';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
type SubmitInput = {
  rating: number;
  message: string;
  improvement?: string;
};
type FeedbackGiftContextValue = {
  status: FeedbackGiftStatus | null;
  showButton: boolean;
  isOpen: boolean;
  isSubmitting: boolean;
  error: string | null;
  justClaimedAmount: number | null;
  rewardCredits: number;
  openFeedbackGift: () => void;
  closeFeedbackGift: () => void;
  dismissButton: () => void;
  submit: (input: SubmitInput) => Promise<void>;
  refresh: () => Promise<void>;
  canReset: boolean;
  isResetting: boolean;
  resetFeedbackGift: () => Promise<void>;
};
const FeedbackGiftContext = createContext<FeedbackGiftContextValue | null>(null);
function readSnoozedUntil(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}
function devForceEligible(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('feedbackGift') === '1';
}
type ProviderProps = {
  children: ReactNode;
  forceEligible?: boolean;
};
export function FeedbackGiftProvider({ children, forceEligible = false }: ProviderProps) {
  const { setCredits, hasActiveSubscription, isAdmin } = useAppUser();
  const [status, setStatus] = useState<FeedbackGiftStatus | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justClaimedAmount, setJustClaimedAmount] = useState<number | null>(null);
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [devOverride, setDevOverride] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  useEffect(() => {
    setSnoozedUntil(readSnoozedUntil());
    setDevOverride(devForceEligible());
  }, []);
  const refresh = useCallback(async () => {
    try {
      const data = await apiClient.request({
        method: 'GET',
        path: paths.rewardsFeedbackGift(),
        response: feedbackGiftStatusResponse,
      });
      setStatus({
        eligible: data.eligible,
        claimed: data.claimed,
        generationCount: data.successfulRuns,
        requiredGenerations: data.requiredRuns,
        rewardCredits: data.rewardCredits,
      });
    } catch {}
  }, []);
  const canEverQualify = hasActiveSubscription || isAdmin || forceEligible || devOverride;
  useEffect(() => {
    if (!canEverQualify) return;
    void refresh();
  }, [canEverQualify, refresh]);
  const effectiveStatus = useMemo<FeedbackGiftStatus | null>(() => {
    if (status) return status;
    if (!forceEligible && !devOverride) return null;
    return {
      eligible: true,
      claimed: false,
      generationCount: FEEDBACK_GIFT_MIN_GENERATIONS,
      requiredGenerations: FEEDBACK_GIFT_MIN_GENERATIONS,
      rewardCredits: FEEDBACK_GIFT_CREDITS,
    };
  }, [status, forceEligible, devOverride]);
  const openFeedbackGift = useCallback(() => {
    setError(null);
    setJustClaimedAmount(null);
    setIsOpen(true);
  }, []);
  const closeFeedbackGift = useCallback(() => {
    setIsOpen(false);
    setError(null);
    setJustClaimedAmount(null);
  }, []);
  const dismissButton = useCallback(() => {
    const until = Date.now() + SNOOZE_MS;
    setSnoozedUntil(until);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(until));
    } catch {}
  }, []);
  const submit = useCallback(
    async ({ rating, message, improvement }: SubmitInput) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setError(null);
      try {
        const data = await apiClient.request({
          method: 'POST',
          path: paths.rewardsFeedbackGift(),
          body: { rating, message, improvement, source: 'web' },
          response: submitFeedbackGiftResponse,
        });
        setCredits(data.balance);
        setJustClaimedAmount(data.creditsAwarded);
        setStatus((current) => (current ? { ...current, eligible: false, claimed: true } : current));
      } catch (err) {
        setError(
          err instanceof ApiError && err.code === 'rewards.feedback_already_claimed'
            ? 'You already claimed this gift.'
            : 'Could not send your feedback. Please try again.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, setCredits],
  );
  const canReset = Boolean(isAdmin && effectiveStatus?.claimed);
  const resetFeedbackGift = useCallback(async () => {
    if (isResetting) return;
    setIsResetting(true);
    setError(null);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.rewardsFeedbackGiftReset(),
        response: resetFeedbackGiftResponse,
      });
      if (data.creditsReclaimed > 0) {
        void refresh();
      }
      setJustClaimedAmount(null);
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'rewards.admin_required'
          ? 'Only admins can reset the feedback gift.'
          : err instanceof ApiError && err.code === 'rewards.feedback_nothing_to_reset'
            ? 'Nothing to reset - this account has no claim.'
            : 'Could not reset the feedback gift.',
      );
    } finally {
      setIsResetting(false);
    }
  }, [isResetting, refresh]);
  const showButton = Boolean(
    (effectiveStatus?.eligible || canReset) && (forceEligible || devOverride || Date.now() >= snoozedUntil),
  );
  const value = useMemo(
    () => ({
      status: effectiveStatus,
      showButton,
      isOpen,
      isSubmitting,
      error,
      justClaimedAmount,
      rewardCredits: effectiveStatus?.rewardCredits ?? FEEDBACK_GIFT_CREDITS,
      openFeedbackGift,
      closeFeedbackGift,
      dismissButton,
      submit,
      refresh,
      canReset,
      isResetting,
      resetFeedbackGift,
    }),
    [
      effectiveStatus,
      showButton,
      isOpen,
      isSubmitting,
      error,
      justClaimedAmount,
      openFeedbackGift,
      closeFeedbackGift,
      dismissButton,
      submit,
      refresh,
      canReset,
      isResetting,
      resetFeedbackGift,
    ],
  );
  return <FeedbackGiftContext.Provider value={value}>{children}</FeedbackGiftContext.Provider>;
}
export function useFeedbackGift() {
  const context = useContext(FeedbackGiftContext);
  if (!context) {
    throw new Error('useFeedbackGift must be used within FeedbackGiftProvider');
  }
  return context;
}
