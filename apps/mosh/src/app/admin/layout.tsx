import { studioOptions } from '@/server/composition/studio-options';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import type { SubscriptionPlanId } from '@/config/subscription-plans';
import { AiConsentProvider } from '@/providers/AiConsentContext';
import { AppUserProvider } from '@/providers/AppUserContext';
import { CreditPaywallProvider } from '@/providers/CreditPaywallContext';
import { OnboardingProvider } from '@/providers/OnboardingContext';
import { accountTypeFor } from '@/features/session';
import { VisibleModesProvider } from '@/modes/_kit/mode-visibility';
import { getApp } from '@/server/composition/app';
import { composeMeSummary } from '@/server/composition/http/me';
import { requireUser } from '@/server/composition/server-actor';
export const dynamic = 'force-dynamic';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  const intendedPath = headerList.get('x-intended-path') ?? '/admin';
  const actor = await requireUser(`/sign-in?redirectTo=${encodeURIComponent(intendedPath)}`);
  const [me, visibleModes] = await Promise.all([
    composeMeSummary(getApp(), actor),
    getApp().generation.listVisibleModes(actor),
  ]);
  if (me.role !== 'admin') {
    redirect('/app');
  }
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
              <div
                data-ground="ink"
                className="app-shell app-grain flex h-[100dvh] min-h-0 flex-col overflow-hidden"
              >
                <DashboardLayout>
                  <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
                </DashboardLayout>
              </div>
            </CreditPaywallProvider>
          </AiConsentProvider>
        </OnboardingProvider>
      </VisibleModesProvider>
    </AppUserProvider>
  );
}
