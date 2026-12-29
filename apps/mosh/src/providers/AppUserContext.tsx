'use client';
import { createContext, useContext, useMemo, useState } from 'react';
import type { RoleContract } from '@/contracts/identity';
import type { AccountType } from '@/features/session';
import type { PlanTier, SubscriptionPlanId } from '@/config/subscription-plans';
type AppUserContextValue = {
  preview: boolean;
  checkoutEnabled: boolean;
  userId: string | null;
  displayName: string;
  credits: number;
  role?: RoleContract;
  accountType: AccountType;
  subscriptionPlan?: SubscriptionPlanId | null;
  subscriptionTier?: PlanTier | null;
  hasActiveSubscription: boolean;
  monthlyCredits: number;
  registeredAt?: string | null;
  isAdmin: boolean;
  setCredits: (credits: number) => void;
};
const AppUserContext = createContext<AppUserContextValue | undefined>(undefined);
type AppUserProviderProps = {
  value: {
    preview?: boolean;
    checkoutEnabled?: boolean;
    userId?: string | null;
    displayName: string;
    credits: number;
    role?: RoleContract;
    accountType?: AccountType;
    subscriptionPlan?: SubscriptionPlanId | null;
    subscriptionTier?: PlanTier | null;
    hasActiveSubscription?: boolean;
    monthlyCredits?: number;
    registeredAt?: string | null;
  };
  children: React.ReactNode;
};
export function AppUserProvider({ value, children }: AppUserProviderProps) {
  const [creditsOverride, setCreditsOverride] = useState<number | null>(null);
  const credits = creditsOverride ?? value.credits;
  const isAdmin = value.role === 'admin';
  const contextValue = useMemo<AppUserContextValue>(
    () => ({
      preview: value.preview ?? false,
      checkoutEnabled: value.checkoutEnabled ?? false,
      userId: value.userId ?? null,
      displayName: value.displayName,
      credits,
      role: value.role,
      accountType: value.accountType ?? (isAdmin ? 'admin' : 'user'),
      subscriptionPlan: value.subscriptionPlan ?? null,
      subscriptionTier: value.subscriptionTier ?? null,
      hasActiveSubscription: value.hasActiveSubscription ?? false,
      monthlyCredits: value.monthlyCredits ?? 0,
      registeredAt: value.registeredAt ?? null,
      isAdmin,
      setCredits: (nextCredits) => setCreditsOverride(nextCredits),
    }),
    [
      value.preview,
      value.checkoutEnabled,
      value.userId,
      value.displayName,
      credits,
      value.role,
      value.accountType,
      value.subscriptionPlan,
      value.subscriptionTier,
      value.hasActiveSubscription,
      value.monthlyCredits,
      value.registeredAt,
      isAdmin,
    ],
  );
  return <AppUserContext.Provider value={contextValue}>{children}</AppUserContext.Provider>;
}
export function useAppUser() {
  const context = useContext(AppUserContext);
  if (!context) {
    return {
      preview: false,
      checkoutEnabled: false,
      userId: null,
      displayName: 'User',
      credits: 0,
      role: undefined,
      accountType: 'user' as const,
      subscriptionPlan: null,
      subscriptionTier: null,
      hasActiveSubscription: false,
      monthlyCredits: 0,
      registeredAt: null,
      isAdmin: false,
      setCredits: () => {},
    };
  }
  return context;
}
