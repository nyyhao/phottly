'use client';
import { errorMessage } from '@/lib/errors';
import { useEffect, useState } from 'react';
import { checkoutSessionResponse } from '@/contracts/billing';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import { ArrowRight, Timer } from '@/components/mosh/icons';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { ChoiceCard, ChoiceCards } from '@/components/mosh/choice-cards';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { Highlight } from '@/components/mosh/marks';
import { Sticker } from '@/components/mosh/sticker';
import { getPlansByBillingCycle, SUBSCRIPTION_PLANS, type SubscriptionPlanId } from '@/config/subscription-plans';
import { formatWinbackPrice, WINBACK_DISCOUNT_PERCENT, winbackDiscountedPrice } from './winback-offer';
import { WINBACK_WINDOW_MS, winbackWindowRemainingMs } from './winback-offer-constants';
import { useAppUser } from '@/providers/AppUserContext';
type WinbackOfferModalProps = {
  isOpen: boolean;
  onClose: () => void;
};
function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
export function WinbackOfferModal({ isOpen, onClose }: WinbackOfferModalProps) {
  const { registeredAt } = useAppUser();
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>('atelier-monthly');
  const [remainingMs, setRemainingMs] = useState<number>(WINBACK_WINDOW_MS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      const id = window.setTimeout(() => {
        setIsSubmitting(false);
        setError(null);
      }, 0);
      return () => window.clearTimeout(id);
    }
    const tick = () => setRemainingMs(winbackWindowRemainingMs(registeredAt));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearInterval(interval);
    };
  }, [isOpen, registeredAt]);
  const monthlyPlans = getPlansByBillingCycle('monthly');
  const selectedPlan = SUBSCRIPTION_PLANS[selectedPlanId];
  const selectedDiscounted = winbackDiscountedPrice(selectedPlan.price);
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
          offer: 'winback',
          successPath: `/app?checkout=success&product=subscription&plan=${selectedPlanId}`,
          cancelPath: '/app?checkout=cancel&product=subscription',
        },
        response: checkoutSessionResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      window.location.href = data.redirectUrl;
    } catch (err) {
      console.error('Winback checkout error');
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
      <DialogContent size="sm">
        <DialogHeader className="pr-6 text-center sm:pr-7">
          <Sticker>One-time offer</Sticker>
          <DialogTitle className="mt-4">
            <Highlight>{WINBACK_DISCOUNT_PERCENT}% off</Highlight> your first month
          </DialogTitle>
          <DialogDescription className="mx-auto">
            Pick a monthly plan and the discount is applied at checkout. Renews at the regular price after your
            first month.
          </DialogDescription>
          <Badge variant="solid" size="lg" className="mt-4">
            <Timer className="text-mosh-accent-text" />
            Offer ends in {formatCountdown(remainingMs)}
          </Badge>
        </DialogHeader>

        {error ? (
          <div className="shrink-0 px-6 sm:px-7">
            <Alert variant="danger">
              <AlertIcon />
              <AlertContent>
                <AlertDescription>{error}</AlertDescription>
              </AlertContent>
            </Alert>
          </div>
        ) : null}

        <DialogBody>
          <ChoiceCards
            aria-label="Monthly plan"
            value={selectedPlanId}
            onValueChange={(value) => setSelectedPlanId(value as SubscriptionPlanId)}
          >
            {monthlyPlans.map((plan) => {
              const discounted = winbackDiscountedPrice(plan.price);
              return (
                <ChoiceCard
                  key={plan.id}
                  value={plan.id}
                  title={plan.name}
                  description={`${plan.creditsPerMonth.toLocaleString()} credits / month`}
                  meta={
                    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                      <span className="text-mosh-accent-text line-through">${plan.price}</span>
                      <span>${formatWinbackPrice(discounted)}</span>
                    </span>
                  }
                />
              );
            })}
          </ChoiceCards>
        </DialogBody>

        <div className="shrink-0 border-t border-mosh-line bg-mosh-accent-soft px-6 py-5 sm:px-7">
          <Button
            size="lg"
            block
            tag={`$${formatWinbackPrice(selectedDiscounted)}`}
            loading={isSubmitting}
            loadingText="Processing…"
            onClick={handleSubscribe}
          >
            Claim {WINBACK_DISCOUNT_PERCENT}% off
            <ArrowRight data-icon="trailing" />
          </Button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-mosh-faint">
            You&rsquo;ll be charged ${formatWinbackPrice(selectedDiscounted)} USD today ({WINBACK_DISCOUNT_PERCENT}
            % off), then ${selectedPlan.price}/month from your second month. Auto-renews until you cancel — cancel
            anytime.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
