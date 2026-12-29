'use client';
import { useState } from 'react';
import { buildAppUpgradeUrl } from '@/components/purchase/subscription-checkout-intent';
import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { ArrowRight, Crown } from '@/components/mosh/icons';
import { PlanFeatureItem } from '@/components/billing/PlanFeatureItem';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/mosh/card';
import { Ground } from '@/components/mosh/ground';
import { Circled } from '@/components/mosh/marks';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { Segmented } from '@/components/mosh/segmented';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableCheck,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/mosh/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/mosh/tabs';
import { CREDIT_PACK_UI_OPTIONS } from '@/config/credit-packs';
import {
  PRICING_SECTION_COPY,
  formatPlanTokenSubtitle,
  getPlanDisplayPricing,
} from '@/config/plan-marketing-copy';
import {
  getPlansByBillingCycle,
  type BillingCycle,
  type PlanTier,
  type SubscriptionPlan,
} from '@/config/subscription-plans';
import { cn } from '@/lib/utils';
const fmt = (value: number) => value.toLocaleString('en-US');
const RANK: Record<PlanTier, number> = { studio: 1, atelier: 2, maison: 3 };
const YEARLY_SAVING = Math.max(
  ...getPlansByBillingCycle('yearly').map((plan) => getPlanDisplayPricing(plan).discountPercent),
);
const COMPARE: {
  label: string;
  value: (plan: SubscriptionPlan) => boolean | string;
}[] = [
  { label: 'Tokens a month', value: (plan) => fmt(plan.creditsPerMonth) },
  { label: 'Standard, HD & 4K video', value: () => true },
  { label: 'UltraReal mode', value: () => true },
  { label: 'Remix mode', value: () => true },
  { label: 'Daily bonus credits', value: (plan) => RANK[plan.tier] >= 2 },
  { label: 'Priority queue', value: (plan) => plan.tier === 'maison' },
  { label: 'Priority support', value: (plan) => plan.tier === 'maison' },
];
function PlanCard({
  plan,
  billingCycle,
  checkoutEnabled,
}: {
  checkoutEnabled: boolean;
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
}) {
  const display = getPlanDisplayPricing(plan);
  const popular = plan.popular;
  const checkClass = popular
    ? 'bg-mosh-primary-fg text-mosh-primary'
    : 'bg-mosh-accent-soft text-mosh-accent-text';
  return (
    <Card
      size="lg"
      variant={popular ? undefined : 'outline'}
      ground={popular ? 'ink' : undefined}
      aria-label={`${plan.name} plan`}
      className={cn('h-full', popular && 'lg:-translate-y-3 lg:-rotate-1')}
    >
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{plan.name}</CardTitle>
          {plan.tier !== 'studio' ? (
            <Crown
              className={cn('h-4 w-4', popular ? 'text-mosh-primary' : 'text-mosh-accent-text')}
              aria-hidden
            />
          ) : null}
          {billingCycle === 'yearly' ? (
            <Badge variant="pink" size="sm">
              {display.discountPercent}% off
            </Badge>
          ) : null}
        </div>
        <p className="text-[12.5px] font-semibold text-mosh-faint">
          {formatPlanTokenSubtitle(plan.creditsPerMonth)}
        </p>
      </CardHeader>

      <div>
        <p className="flex flex-wrap items-end gap-x-2 gap-y-1">
          {display.compareAtPrice !== display.price ? (
            <span className="text-[20px] font-bold leading-none text-mosh-faint line-through">
              ${display.compareAtPrice}
            </span>
          ) : null}
          <NumberTicker
            value={display.price}
            prefix="$"
            display
            className="text-[44px] leading-[0.85] tracking-[-0.03em] sm:text-[52px]"
          />
        </p>
        <p className="mt-1.5 text-[13px] font-semibold text-mosh-muted">
          per month{billingCycle === 'yearly' ? ', billed annually' : ''}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button asChild block size="lg">
          <Link href={checkoutEnabled ? buildAppUpgradeUrl(plan.id) : '/app/ai-studio'}>
            {checkoutEnabled ? 'Subscribe' : 'Open studio'}
            <ArrowRight />
          </Link>
        </Button>
        {display.savingsVsMonthly != null && display.savingsVsMonthly > 0 ? (
          <p className="text-center text-[12px] font-semibold text-mosh-muted">
            Save ${display.savingsVsMonthly.toLocaleString()} compared to monthly
          </p>
        ) : null}
      </div>

      <CardContent>
        <ul className="flex flex-col gap-2.5 text-[13.5px] font-medium">
          {plan.features.map((feature) => (
            <PlanFeatureItem key={feature} feature={feature} checkClass={checkClass} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
export default function PricingClient({ checkoutEnabled }: { checkoutEnabled: boolean }) {
  const [activeTab, setActiveTab] = useState<'subscription' | 'credits'>('subscription');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const subscriptionPlans = getPlansByBillingCycle(billingCycle);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main id="main" className="relative">
        <Ground asChild tone="paper">
          <section className="px-5 py-16 sm:px-8 sm:py-20">
            <div className="mx-auto w-full max-w-[1080px]">
              <header className="text-center">
                {!checkoutEnabled && <p className="mb-6 font-bold">Example pricing · Checkout is disabled</p>}
                <p className="mosh-kicker text-mosh-accent-text">{PRICING_SECTION_COPY.eyebrow}</p>
                <h1 className="mosh-display mx-auto mt-4 max-w-[18ch] text-balance text-[36px] sm:text-[48px] lg:text-[56px]">
                  {PRICING_SECTION_COPY.titleLead} <Circled>{PRICING_SECTION_COPY.titleAccent}</Circled>
                </h1>
                <p className="mx-auto mt-5 max-w-md text-[16px] leading-relaxed text-mosh-muted">
                  {PRICING_SECTION_COPY.subline}
                </p>
              </header>

              <Tabs
                value={activeTab}
                onValueChange={(value) => setActiveTab(value as 'subscription' | 'credits')}
                className="mt-10"
              >
                <div className="flex justify-center">
                  <TabsList aria-label="Pricing view">
                    <TabsTrigger value="subscription">Subscribe</TabsTrigger>
                    <TabsTrigger value="credits">Credit packs</TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent
                  value="subscription"
                  forceMount
                  className={cn('mt-10', activeTab !== 'subscription' && 'hidden')}
                >
                  <div className="flex justify-center">
                    <Segmented
                      fit="content"
                      aria-label="Billing period"
                      value={billingCycle}
                      onValueChange={setBillingCycle}
                      options={[
                        { value: 'monthly', label: 'Monthly' },
                        { value: 'yearly', label: `Yearly · save up to ${YEARLY_SAVING}%` },
                      ]}
                    />
                  </div>

                  <div className="mt-10 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
                    {subscriptionPlans.map((plan) => (
                      <PlanCard
                        checkoutEnabled={checkoutEnabled}
                        key={plan.id}
                        plan={plan}
                        billingCycle={billingCycle}
                      />
                    ))}
                  </div>

                  <Table variant="boxed" minWidth={560} containerClassName="mt-14">
                    <TableCaption className="sr-only">Compare plans</TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-auto py-5 normal-case tracking-normal text-mosh-fg">
                          <span className="mosh-display text-[20px]">Compare</span>
                        </TableHead>
                        {subscriptionPlans.map((plan) => (
                          <TableHead
                            key={plan.id}
                            align="center"
                            highlight={plan.popular}
                            className={cn(
                              'h-auto py-5 normal-case tracking-normal',
                              !plan.popular && 'text-mosh-fg',
                            )}
                          >
                            <span className="mosh-display block text-[18px]">{plan.name}</span>
                            <span className="mt-1 block text-[12.5px] font-semibold">
                              ${getPlanDisplayPricing(plan).price}/mo
                            </span>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {COMPARE.map((row) => (
                        <TableRow key={row.label}>
                          <TableHead
                            scope="row"
                            className="h-auto py-3.5 text-[14px] font-semibold normal-case tracking-normal text-mosh-fg"
                          >
                            {row.label}
                          </TableHead>
                          {subscriptionPlans.map((plan) => (
                            <TableCell key={plan.id} align="center" highlight={plan.popular}>
                              <TableCheck value={row.value(plan)} />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  <p className="mx-auto mt-8 max-w-2xl text-center text-[12.5px] leading-relaxed text-mosh-faint">
                    {PRICING_SECTION_COPY.usageFootnote}
                  </p>
                  <p className="mt-3 text-center text-[12.5px] text-mosh-faint">
                    {PRICING_SECTION_COPY.legalFootnote}
                  </p>
                </TabsContent>

                <TabsContent
                  value="credits"
                  forceMount
                  className={cn('mt-10', activeTab !== 'credits' && 'hidden')}
                >
                  <p className="text-center text-[14px] font-semibold text-mosh-muted">
                    Add credits with a one-time purchase.
                  </p>

                  <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {CREDIT_PACK_UI_OPTIONS.map((pack) => (
                      <Card
                        key={pack.id}
                        variant={pack.highlight ? undefined : 'outline'}
                        ground={pack.highlight ? 'ink' : undefined}
                        className="relative"
                      >
                        {pack.highlight ? (
                          <Badge variant="pink" size="sm" className="absolute right-5 top-5">
                            Best
                          </Badge>
                        ) : null}
                        <p className="mosh-kicker text-mosh-faint">{pack.title}</p>
                        <NumberTicker
                          value={pack.price}
                          prefix="$"
                          display
                          className="mt-3 text-[30px] leading-none"
                        />
                        <p className="mt-1.5 text-[13px] font-bold text-mosh-accent-text">
                          {pack.credits.toLocaleString()} credits
                        </p>
                        <p className="mt-1 text-[12px] text-mosh-muted">{pack.subtitle}</p>
                        <Button asChild block size="sm" className="mt-5">
                          <Link href={checkoutEnabled ? '/purchase' : '/app/ai-studio'}>
                            {checkoutEnabled ? 'Buy' : 'Open studio'}
                            <ArrowRight />
                          </Link>
                        </Button>
                      </Card>
                    ))}
                  </div>

                  <p className="mt-8 text-center text-[12.5px] text-mosh-faint">
                    Credits are added after payment is confirmed.
                  </p>
                </TabsContent>
              </Tabs>
            </div>
          </section>
        </Ground>
      </main>
    </div>
  );
}
