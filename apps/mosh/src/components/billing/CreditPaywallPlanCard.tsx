import { Crown } from '@/components/mosh/icons';
import { Badge } from '@/components/mosh/badge';
import { ChoiceCard } from '@/components/mosh/choice-cards';
import { Doodle } from '@/components/mosh/doodle';
import { getPlanDisplayPricing } from '@/config/plan-marketing-copy';
import type { BillingCycle, SubscriptionPlan } from '@/config/subscription-plans';
import { formatWinbackPrice, winbackDiscountedPrice } from './winback-offer';
import { cn } from '@/lib/utils';
interface CreditPaywallPlanCardProps {
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
  isActivePlan: boolean;
  activeSubscription: boolean;
  winbackPercent?: number;
}
export function CreditPaywallPlanCard({
  plan,
  billingCycle,
  isActivePlan,
  activeSubscription,
  winbackPercent,
}: CreditPaywallPlanCardProps) {
  const display = getPlanDisplayPricing(plan);
  const disabled = activeSubscription && !isActivePlan;
  const features = plan.features.filter(
    (feature) => feature !== `${plan.creditsPerMonth.toLocaleString()} tokens a month`,
  );
  return (
    <ChoiceCard
      value={plan.id}
      disabled={disabled}
      title={plan.name}
      badge={
        <>
          {plan.tier !== 'studio' ? (
            <Crown className={cn('size-3', plan.tier === 'maison' ? 'text-mosh-accent-text' : 'text-mosh-fg')} />
          ) : null}
          {isActivePlan ? (
            <Badge variant="solid" size="sm">
              Active
            </Badge>
          ) : plan.popular && !activeSubscription ? (
            <Badge variant="pink" size="sm">
              Most picked
            </Badge>
          ) : null}
        </>
      }
      meta={
        billingCycle === 'monthly' && winbackPercent ? (
          <span className="inline-flex flex-wrap items-baseline justify-end gap-x-1.5 whitespace-nowrap">
            <span className="text-mosh-accent-text line-through">${plan.price}</span>
            <span>${formatWinbackPrice(winbackDiscountedPrice(plan.price))}</span>
            <span className="text-[10px] normal-case opacity-70">first month</span>
          </span>
        ) : (
          <span className="inline-flex flex-wrap items-baseline justify-end gap-x-1.5 whitespace-nowrap">
            {billingCycle === 'yearly' && display.compareAtPrice !== display.price ? (
              <span className="text-mosh-accent-text line-through">${display.compareAtPrice}</span>
            ) : null}
            <span>${display.price}</span>
            <span className="text-[10px] normal-case opacity-70">
              {billingCycle === 'yearly' ? 'mo · yearly' : 'month'}
            </span>
          </span>
        )
      }
      description={
        <>
          {plan.creditsPerMonth.toLocaleString()} credits / month
          <span className="mt-2 hidden flex-col gap-1.5 border-t border-current/15 pt-2.5 text-[12.5px] opacity-90 group-data-[state=checked]/card:flex">
            {features.map((feature) => (
              <span key={feature} className="flex items-start gap-2">
                <Doodle kind="check" stroke={3.2} className="mt-0.5 size-3.5 shrink-0" />
                {feature}
              </span>
            ))}
          </span>
        </>
      }
    />
  );
}
