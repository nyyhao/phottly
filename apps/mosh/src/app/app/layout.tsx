import { studioOptions } from '@/server/composition/studio-options';
import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { headers } from 'next/headers';
import '@/styles/studio.css';
import '@/components/riot-studio/riot-studio.css';
import { WinbackOfferController } from '@/components/billing/WinbackOfferController';
import { Toaster } from '@/components/mosh/toast';
import { PendingSubscriptionUpgradeHandler } from '@/components/purchase/PendingSubscriptionUpgradeHandler';
import type { SubscriptionPlanId } from '@/config/subscription-plans';
import { AiConsentProvider } from '@/providers/AiConsentContext';
import { AppUserProvider } from '@/providers/AppUserContext';
import { CreditPaywallProvider } from '@/providers/CreditPaywallContext';
import { OnboardingProvider } from '@/providers/OnboardingContext';
import { ApiQueryProvider } from '@/features/api';
import { accountTypeFor, meKeys } from '@/features/session';
import { VisibleModesProvider } from '@/modes/_kit/mode-visibility';
import { getApp } from '@/server/composition/app';
import { composeMeSummary } from '@/server/composition/http/me';
import { requireUser } from '@/server/composition/server-actor';
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  const intendedPath = headerList.get('x-intended-path') ?? '/app';
  const actor = await requireUser(`/sign-in?redirectTo=${encodeURIComponent(intendedPath)}`);
  const [me, visibleModes] = await Promise.all([
    composeMeSummary(getApp(), actor),
    getApp().generation.listVisibleModes(actor),
  ]);
  const queryClient = new QueryClient();
  queryClient.setQueryData(meKeys.me, me);
  const sub = me.subscription;
  const subscriptionPlan: SubscriptionPlanId | null =
    sub.hasActiveSubscription && sub.billingCycle !== 'weekly'
      ? (`${sub.planTier}-${sub.billingCycle}` as SubscriptionPlanId)
      : null;
  const options = studioOptions();
  return (
    <AppUserProvider
      value={{
        ...options,
        userId: me.userId,
        displayName: me.displayName,
        credits: me.creditsBalance,
        role: me.role,
        accountType: accountTypeFor(me),
        subscriptionPlan,
        subscriptionTier: sub.hasActiveSubscription ? sub.planTier : null,
        hasActiveSubscription: sub.hasActiveSubscription,
        monthlyCredits: sub.hasActiveSubscription ? sub.monthlyCredits : 0,
        registeredAt: me.registeredAt,
      }}
    >
      <VisibleModesProvider {...visibleModes}>
        <OnboardingProvider>
          <AiConsentProvider initialGates={me.gates}>
            <CreditPaywallProvider>
              {options.checkoutEnabled && <PendingSubscriptionUpgradeHandler />}
              {options.checkoutEnabled && <WinbackOfferController />}
              <div
                data-ground="ink"
                className="app-shell app-grain rt pk rt-studio flex h-[100dvh] min-h-0 flex-col overflow-hidden"
              >
                <ApiQueryProvider>
                  <HydrationBoundary state={dehydrate(queryClient)}>
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
                  </HydrationBoundary>
                </ApiQueryProvider>
              </div>

              <Toaster position="top-center" />
            </CreditPaywallProvider>
          </AiConsentProvider>
        </OnboardingProvider>
      </VisibleModesProvider>
    </AppUserProvider>
  );
}
