'use client';
import { errorMessage } from '@/lib/errors';
import { useEffect, useState } from 'react';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { ChoiceCards } from '@/components/mosh/choice-cards';
import { Dialog, DialogBody, DialogContent } from '@/components/mosh/dialog';
import { Segmented } from '@/components/mosh/segmented';
import { Spinner } from '@/components/mosh/spinner';
import { Tabs, TabsContent } from '@/components/mosh/tabs';
import { CREDIT_PACK_UI_OPTIONS } from '@/config/credit-packs';
import { checkoutSessionResponse, portalSessionResponse, subscriptionSummaryResponse } from '@/contracts/billing';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import { SUBSCRIPTION_PLANS, getPlansByBillingCycle, type BillingCycle } from '@/config/subscription-plans';
import { useAppUser } from '@/providers/AppUserContext';
import { useWinbackOfferUnlocked, WINBACK_DISCOUNT_PERCENT, winbackDiscountedPrice } from './winback-offer';
import type { CreditPaywallModalProps } from './CreditPaywallModal.types';
import { CreditPaywallModalFooter } from './CreditPaywallModalFooter';
import { CreditPaywallModalHeader } from './CreditPaywallModalHeader';
import { CreditPaywallModalTabs } from './CreditPaywallModalTabs';
import { CreditPaywallPackCard } from './CreditPaywallPackCard';
import { CreditPaywallPlanCard } from './CreditPaywallPlanCard';
export function CreditPaywallModal({ isOpen = true, onClose = () => {}, initialPlanId }: CreditPaywallModalProps) {
  const { isAdmin, hasActiveSubscription } = useAppUser();
  const winbackUnlocked = useWinbackOfferUnlocked();
  const [activeTab, setActiveTab] = useState<'subscription' | 'credits'>('subscription');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('atelier-yearly');
  const [selectedPackId, setSelectedPackId] = useState<string | undefined>(
    CREDIT_PACK_UI_OPTIONS.find((option) => option.highlight)?.id ?? CREDIT_PACK_UI_OPTIONS[1]?.id,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSubscription, setActiveSubscription] = useState<{
    plan: string;
    interval: 'monthly' | 'yearly';
    currentPeriodEnd: string;
    cancelAtPeriodEnd?: boolean;
  } | null>(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);
  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      setError(null);
      return;
    }
    let active = true;
    const fetchSubscriptionStatus = async () => {
      setIsLoadingSubscription(true);
      try {
        const data = await apiClient.request({
          method: 'GET',
          path: paths.billingSubscription(),
          response: subscriptionSummaryResponse,
        });
        if (!active) return;
        if (data.hasActiveSubscription) {
          const interval = data.billingCycle === 'yearly' ? 'yearly' : 'monthly';
          setActiveSubscription({
            plan: `${data.planTier}-${data.billingCycle}`,
            interval,
            currentPeriodEnd: data.currentPeriodEnd,
            cancelAtPeriodEnd: data.cancelAtPeriodEnd,
          });
          if (data.billingCycle === 'monthly' || data.billingCycle === 'yearly') {
            setBillingCycle(data.billingCycle);
            if (!initialPlanId) setSelectedPlanId(`${data.planTier}-${data.billingCycle}`);
          }
        } else {
          setActiveSubscription(null);
        }
      } catch {
        if (active) setError('Unable to check your subscription. Please try again.');
      } finally {
        if (active) setIsLoadingSubscription(false);
      }
    };
    void fetchSubscriptionStatus();
    return () => {
      active = false;
    };
  }, [isOpen, initialPlanId]);
  useEffect(() => {
    if (!isOpen || !initialPlanId) return;
    const plan = SUBSCRIPTION_PLANS[initialPlanId];
    if (!plan) return;
    setSelectedPlanId(initialPlanId);
    setBillingCycle(plan.billingCycle);
    setActiveTab('subscription');
  }, [initialPlanId, isOpen]);
  const plans = getPlansByBillingCycle(billingCycle);
  const selectedPlan = SUBSCRIPTION_PLANS[selectedPlanId as keyof typeof SUBSCRIPTION_PLANS] ?? plans[1];
  const selectedPack = CREDIT_PACK_UI_OPTIONS.find((option) => option.id === selectedPackId);
  const canAccessCreditPacks = isAdmin || hasActiveSubscription || Boolean(activeSubscription);
  const winbackActive = winbackUnlocked && !hasActiveSubscription && !activeSubscription;
  const winbackAppliesToSelected = winbackActive && selectedPlan?.billingCycle === 'monthly';
  const handleBillingChange = (opt: BillingCycle) => {
    setBillingCycle(opt);
    const planTier = selectedPlanId.split('-')[0];
    setSelectedPlanId(`${planTier}-${opt}`);
  };
  const handleSubscribe = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.billingCheckoutSessions(),
        body: {
          kind: 'subscription',
          planTier: selectedPlan.tier,
          billingCycle: selectedPlan.billingCycle,
          ...(winbackAppliesToSelected ? { offer: 'winback' as const } : {}),
          successPath: `/app?checkout=success&product=subscription&plan=${selectedPlanId}`,
          cancelPath: '/app?checkout=cancel&product=subscription',
        },
        response: checkoutSessionResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      window.location.href = data.redirectUrl;
    } catch (err) {
      console.error('Subscription checkout error');
      setError(errorMessage(err, 'Something went wrong'));
      setIsSubmitting(false);
    }
  };
  const handleManageSubscription = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.billingPortalSessions(),
        body: { returnPath: '/app/ai-studio' },
        response: portalSessionResponse,
      });
      window.location.href = data.url;
    } catch {
      console.error('Portal error');
      setError('Could not open billing portal');
      setIsSubmitting(false);
    }
  };
  const handleBuyCredits = async () => {
    if (!canAccessCreditPacks || !selectedPack || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.billingCheckoutSessions(),
        body: {
          kind: 'credit_pack',
          packId: selectedPack.id,
          successPath: '/app?checkout=success&product=credits',
          cancelPath: '/app?checkout=cancel&product=credits',
        },
        response: checkoutSessionResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      window.location.href = data.redirectUrl;
    } catch (err) {
      console.error('Checkout error');
      setError(errorMessage(err, 'Something went wrong'));
      setIsSubmitting(false);
    }
  };
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent size="md">
        <CreditPaywallModalHeader activeSubscription={activeSubscription} />

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'subscription' | 'credits')}
          className="min-h-0 flex-1 gap-0"
        >
          <div className="shrink-0 px-6 sm:px-7">
            <CreditPaywallModalTabs />
          </div>

          {error ? (
            <div className="shrink-0 px-6 pt-3 sm:px-7">
              <Alert variant="danger">
                <AlertIcon />
                <AlertContent>
                  <AlertDescription>{error}</AlertDescription>
                </AlertContent>
              </Alert>
            </div>
          ) : null}

          <DialogBody className="pt-4">
            {isLoadingSubscription ? (
              <div className="flex flex-col items-center gap-3 py-10">
                <Spinner />
                <p className="text-[12.5px] font-semibold text-mosh-faint">Loading your plan…</p>
              </div>
            ) : (
              <>
                <TabsContent value="subscription" className="flex flex-col gap-3">
                  {winbackActive ? (
                    <div className="rounded-mosh-md bg-mosh-primary px-4 py-3 text-center text-[13px] font-bold leading-snug text-mosh-primary-fg">
                      Your {WINBACK_DISCOUNT_PERCENT}% first-month discount is unlocked — applied automatically on
                      monthly plans.
                    </div>
                  ) : null}

                  <div className="flex justify-center">
                    <div className="flex max-w-full justify-center">
                      <Segmented<BillingCycle>
                        fit="content"
                        aria-label="Billing period"
                        value={billingCycle}
                        onValueChange={handleBillingChange}
                        disabled={Boolean(activeSubscription)}
                        options={[
                          { value: 'monthly', label: 'Monthly' },
                          {
                            value: 'yearly',
                            label: (
                              <>
                                <span className="max-sm:hidden">Yearly · save up to 20%</span>
                                <span className="sm:hidden">Yearly · save 20%</span>
                              </>
                            ),
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <ChoiceCards
                    aria-label="Plan"
                    value={activeSubscription ? activeSubscription.plan : selectedPlanId}
                    onValueChange={(value) => {
                      if (!activeSubscription) setSelectedPlanId(value);
                    }}
                  >
                    {plans.map((plan) => (
                      <CreditPaywallPlanCard
                        key={plan.id}
                        plan={plan}
                        billingCycle={billingCycle}
                        isActivePlan={activeSubscription?.plan === plan.id}
                        activeSubscription={Boolean(activeSubscription)}
                        winbackPercent={
                          winbackActive && billingCycle === 'monthly' ? WINBACK_DISCOUNT_PERCENT : undefined
                        }
                      />
                    ))}
                  </ChoiceCards>
                </TabsContent>

                <TabsContent value="credits" className="flex flex-col gap-3">
                  {!canAccessCreditPacks ? (
                    <Alert variant="promo">
                      <AlertIcon />
                      <AlertDescription className="min-w-0 flex-1">
                        An active subscription plan is required to purchase credit packs. Subscribe first to unlock
                        one-time top-ups.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <p className="mb-1 text-center text-[12.5px] font-semibold text-mosh-faint">
                      Add credits with a one-time purchase.
                    </p>
                  )}

                  <ChoiceCards
                    aria-label="Credit pack"
                    value={selectedPackId}
                    onValueChange={(value) => {
                      if (canAccessCreditPacks) setSelectedPackId(value);
                    }}
                  >
                    {CREDIT_PACK_UI_OPTIONS.map((pack) => (
                      <CreditPaywallPackCard
                        key={pack.id}
                        pack={pack}
                        canAccessCreditPacks={canAccessCreditPacks}
                      />
                    ))}
                  </ChoiceCards>
                </TabsContent>
              </>
            )}
          </DialogBody>
        </Tabs>

        <CreditPaywallModalFooter
          activeTab={activeTab}
          activeSubscription={activeSubscription}
          isSubmitting={isSubmitting}
          winbackFirstMonthPrice={
            winbackAppliesToSelected && selectedPlan ? winbackDiscountedPrice(selectedPlan.price) : undefined
          }
          selectedPlan={selectedPlan}
          selectedPack={selectedPack}
          canAccessCreditPacks={canAccessCreditPacks}
          handleManageSubscription={handleManageSubscription}
          handleSubscribe={handleSubscribe}
          handleBuyCredits={handleBuyCredits}
          setActiveTab={setActiveTab}
        />
      </DialogContent>
    </Dialog>
  );
}
