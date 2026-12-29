import { ArrowRight } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { formatWinbackPrice } from './winback-offer';
interface Plan {
  price: number;
  amountCents: number;
  billingCycle: 'monthly' | 'yearly';
}
interface Pack {
  credits: number;
}
interface CreditPaywallModalFooterProps {
  activeTab: 'subscription' | 'credits';
  activeSubscription: {
    plan: string;
    interval: 'monthly' | 'yearly';
    currentPeriodEnd: string;
    cancelAtPeriodEnd?: boolean;
  } | null;
  isSubmitting: boolean;
  selectedPlan: Plan | undefined;
  selectedPack: Pack | undefined;
  winbackFirstMonthPrice?: number;
  canAccessCreditPacks: boolean;
  handleManageSubscription: () => void;
  handleSubscribe: () => void;
  handleBuyCredits: () => void;
  setActiveTab: (tab: 'subscription' | 'credits') => void;
}
export function CreditPaywallModalFooter({
  activeTab,
  activeSubscription,
  isSubmitting,
  selectedPlan,
  selectedPack,
  winbackFirstMonthPrice,
  canAccessCreditPacks,
  handleManageSubscription,
  handleSubscribe,
  handleBuyCredits,
  setActiveTab,
}: CreditPaywallModalFooterProps) {
  const subscribePrice =
    typeof winbackFirstMonthPrice === 'number' ? formatWinbackPrice(winbackFirstMonthPrice) : selectedPlan?.price;
  return (
    <div className="shrink-0 border-t border-mosh-line bg-mosh-accent-soft px-6 py-5 sm:px-7">
      {activeTab === 'subscription' ? (
        activeSubscription ? (
          <Button size="lg" block onClick={handleManageSubscription} loading={isSubmitting} loadingText="Loading…">
            Manage subscription
            <ArrowRight data-icon="trailing" />
          </Button>
        ) : (
          <Button
            size="lg"
            block
            tag={subscribePrice != null ? `$${subscribePrice}` : undefined}
            onClick={handleSubscribe}
            loading={isSubmitting}
            loadingText="Processing…"
          >
            Subscribe
            <ArrowRight data-icon="trailing" />
          </Button>
        )
      ) : canAccessCreditPacks ? (
        <Button
          size="lg"
          block
          onClick={handleBuyCredits}
          disabled={!selectedPack}
          loading={isSubmitting}
          loadingText="Processing…"
        >
          Buy {selectedPack?.credits.toLocaleString()} credits
          <ArrowRight data-icon="trailing" />
        </Button>
      ) : (
        <Button size="lg" block onClick={() => setActiveTab('subscription')}>
          Subscribe to unlock credit packs
          <ArrowRight data-icon="trailing" />
        </Button>
      )}

      {activeTab === 'subscription' &&
        !activeSubscription &&
        selectedPlan &&
        (typeof winbackFirstMonthPrice === 'number' ? (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-mosh-faint">
            You’ll be charged ${formatWinbackPrice(winbackFirstMonthPrice)} USD today (discount applied), then $
            {(selectedPlan.amountCents / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
            automatically every month from your second month. Your subscription auto-renews until you cancel -
            cancel anytime from “Manage subscription.”
          </p>
        ) : (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-mosh-faint">
            You’ll be charged $
            {(selectedPlan.amountCents / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} USD today,
            then automatically every {selectedPlan.billingCycle === 'yearly' ? 'year' : 'month'} at the same price.
            Your subscription auto-renews until you cancel - cancel anytime from “Manage subscription.”
          </p>
        ))}
    </div>
  );
}
