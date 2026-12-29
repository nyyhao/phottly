'use client';
import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import {
  APP_UPGRADE_ENTRY_PATH,
  clearPendingSubscriptionPlan,
  parseSubscriptionPlanIdFromSearchParam,
  peekPendingSubscriptionPlan,
} from './subscription-checkout-intent';
function PendingSubscriptionUpgradeHandlerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openCreditPaywall } = useCreditPaywall();
  const { credits } = useAppUser();
  const handledRef = useRef(false);
  useEffect(() => {
    if (handledRef.current) return;
    const upgradeFlag = searchParams.get('upgrade');
    const planFromUrl = parseSubscriptionPlanIdFromSearchParam(searchParams.get('planId'));
    const planFromStorage = peekPendingSubscriptionPlan();
    const planId = planFromUrl ?? planFromStorage;
    const shouldOpen = upgradeFlag === '1' || planFromUrl !== null || planFromStorage !== null;
    if (!shouldOpen) return;
    handledRef.current = true;
    clearPendingSubscriptionPlan();
    openCreditPaywall({
      requiredCredits: 0,
      currentCredits: credits,
      initialPlanId: planId ?? undefined,
    });
    if (upgradeFlag === '1' || planFromUrl) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('upgrade');
      params.delete('planId');
      const query = params.toString();
      router.replace(query ? `${APP_UPGRADE_ENTRY_PATH}?${query}` : APP_UPGRADE_ENTRY_PATH, { scroll: false });
    }
  }, [credits, openCreditPaywall, router, searchParams]);
  return null;
}
export function PendingSubscriptionUpgradeHandler() {
  return (
    <Suspense fallback={null}>
      <PendingSubscriptionUpgradeHandlerInner />
    </Suspense>
  );
}
