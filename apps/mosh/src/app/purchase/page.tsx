import { studioOptions } from '@/server/composition/studio-options';
import { redirect } from 'next/navigation';
import { BuyCreditsButton } from '@/components/purchase/BuyCreditsButton';
import { Card, CardContent, CardFooter, CardHeader, CardKicker, CardTitle } from '@/components/mosh/card';
import { Doodle } from '@/components/mosh/doodle';
import { Ground } from '@/components/mosh/ground';
import { CREDIT_PACK_UI_OPTIONS } from '@/config/credit-packs';
import { requireUser } from '@/server/composition/server-actor';
import { cn } from '@/lib/utils';
export const dynamic = 'force-dynamic';
export default async function PurchasePage() {
  await requireUser('/sign-in?redirectTo=/purchase');
  if (!studioOptions().checkoutEnabled) redirect('/pricing');
  return (
    <Ground tone="ink" className="min-h-[100svh] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-5xl">
        <header className="text-center">
          <p className="mosh-kicker text-mosh-accent-text">Credits</p>
          <h1 className="mosh-display mt-3 text-[36px] sm:text-[48px]">Top up credits</h1>
          <p className="mx-auto mt-3 max-w-[52ch] text-[15px] leading-relaxed text-mosh-muted">
            Add credits to your existing plan.
          </p>
        </header>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {CREDIT_PACK_UI_OPTIONS.map((pack) => (
            <Card
              key={pack.id}
              variant="outline"
              className={cn('relative', pack.highlight && 'ring-mosh-pink shadow-mosh-glow')}
            >
              <CardHeader>
                <CardKicker>Credit pack</CardKicker>
                <CardTitle>{pack.credits.toLocaleString()} credits</CardTitle>
                <p className="text-[13.5px] font-semibold text-mosh-muted">{pack.subtitle}</p>
              </CardHeader>

              <p className="mosh-display text-[40px] leading-none">${pack.price.toFixed(2)}</p>

              <CardContent>
                <ul className="flex flex-col gap-2">
                  {pack.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2 text-[14px] font-medium">
                      <Doodle kind="check" stroke={3.4} className="size-4 shrink-0 text-mosh-accent-text" />
                      {perk}
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter>
                <BuyCreditsButton creditPackId={pack.id} className="w-full">
                  Buy for ${pack.price.toFixed(2)}
                </BuyCreditsButton>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </Ground>
  );
}
