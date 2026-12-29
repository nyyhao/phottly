'use client';
import { FeedbackGiftButton } from '@/components/dashboard/FeedbackGiftButton';
import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronUp, Clapperboard, Crown, EyeOff, LogOut, ScanFace, Trash2 } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { Logo } from '@/components/mosh/logo';
import { NavGroup, NavList } from '@/components/mosh/nav-list';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { Sticker } from '@/components/mosh/sticker';
import { formatCredits } from '@/components/dashboard/Sidebar.utils';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { useOnboarding } from '@/providers/OnboardingContext';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useAppPreferenceToggle } from '@/hooks/use-app-preferences';
import {
  openWinbackOfferModal,
  useWinbackOfferUnlocked,
  WINBACK_DISCOUNT_PERCENT,
} from '@/components/billing/winback-offer';
import { isWithinWinbackWindow } from '@/components/billing/winback-offer-constants';
import { useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { RiotBonusChip } from './RiotBonusChip';
import { StudioNavLink } from './StudioNavLink';
import { getStudioNavSections } from './studio-nav';
function CreditsCard() {
  const { credits, preview, checkoutEnabled } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const openPaywall = () => openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
  return (
    <Card size="sm" className="gap-3">
      <button
        type="button"
        onClick={openPaywall}
        aria-label={`${formatCredits(credits)} credits. Open credit details`}
        className="mosh-focus group block w-full rounded-mosh-xs text-left"
      >
        <span className="mosh-kicker block text-[9.5px] text-mosh-faint">
          {preview ? 'Preview credits' : 'Credits'}
        </span>
        <NumberTicker
          value={credits}
          display
          className="mt-1.5 block text-[26px] leading-none text-mosh-fg transition-colors group-hover:text-mosh-blush"
        />
      </button>
      <div className="flex items-center gap-1.5">
        <RiotBonusChip layout="chip" />
        <Button size="sm" variant="secondary" onClick={openPaywall} className="h-10 flex-1">
          {checkoutEnabled ? 'Get more' : 'Details'}
        </Button>
      </div>
    </Card>
  );
}
function AccountMenu() {
  const { displayName, credits, checkoutEnabled, accountType, hasActiveSubscription, registeredAt } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const { replayOnboarding } = useOnboarding();
  const { consentActive, requestConsent, revokeConsent } = useAiConsent();
  const [hideFailed, setHideFailed] = useAppPreferenceToggle('hideFailedGenerations');
  const winbackUnlocked = useWinbackOfferUnlocked();
  const showWinback =
    checkoutEnabled && winbackUnlocked && !hasActiveSubscription && isWithinWinbackWindow(registeredAt);
  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className="mosh-focus mosh-press group flex w-full items-center gap-3 rounded-[18px] p-2 text-left transition-colors hover:bg-mosh-fg/5 data-[state=open]:bg-mosh-raised-2"
          >
            <Avatar name={displayName} size="md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold text-mosh-fg">{displayName}</span>
              <span className="block truncate text-[11.5px] font-semibold capitalize text-mosh-faint">
                {accountType}
              </span>
            </span>
            <ChevronUp className="h-4 w-4 shrink-0 rotate-180 text-mosh-faint transition-transform group-data-[state=open]:rotate-0" />
          </button>
        </DropdownMenuTrigger>

        {showWinback && (
          <Sticker asChild tone="white" interactive rotate={-4} className="absolute -top-2 left-8 z-10">
            <button
              type="button"
              onClick={openWinbackOfferModal}
              aria-label={`${WINBACK_DISCOUNT_PERCENT}% off your first month`}
            >
              -{WINBACK_DISCOUNT_PERCENT}%
            </button>
          </Sticker>
        )}

        <DropdownMenuContent align="start" side="top" className="w-[280px]">
          <div className="px-3 pb-3 pt-2.5">
            <p className="truncate text-[15px] font-extrabold leading-tight text-mosh-fg">{displayName}</p>
            <p className="mt-1 text-[12px] font-semibold text-mosh-muted">
              <span className="capitalize">{accountType}</span> · {formatCredits(credits)} credits
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            icon={<Crown />}
            onSelect={() => openCreditPaywall({ requiredCredits: 0, currentCredits: credits })}
          >
            {checkoutEnabled ? 'Upgrade plan' : 'Credit details'}
          </DropdownMenuItem>
          <DropdownMenuCheckboxItem
            icon={<ScanFace />}
            checked={consentActive}
            onCheckedChange={(checked) => (checked ? void requestConsent() : void revokeConsent())}
          >
            AI data processing
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem icon={<EyeOff />} checked={hideFailed} onCheckedChange={setHideFailed}>
            Hide failed generations
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem icon={<Clapperboard />} onSelect={replayOnboarding}>
            Replay tour
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={<Trash2 />} variant="danger" asChild>
            <Link href="/account/delete">Delete account</Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            icon={<LogOut />}
            onSelect={() => {
              window.location.href = '/logout';
            }}
          >
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
export function StudioSidebar() {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const activeTab = searchParams?.get('tab') ?? null;
  const { isAdmin } = useAppUser();
  const isModeVisible = useIsModeVisible();
  const sections = useMemo(() => getStudioNavSections(isAdmin, isModeVisible), [isAdmin, isModeVisible]);
  return (
    <aside className="hidden w-[244px] shrink-0 flex-col border-r border-mosh-line bg-mosh-bg lg:flex">
      <div className="flex h-[88px] shrink-0 items-center px-6">
        <Link
          href="/"
          aria-label="Phottly home"
          className="mosh-focus text-[46px] text-mosh-fg transition-colors hover:text-mosh-blush"
        >
          <Logo />
        </Link>
      </div>

      <div className="mosh-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4" data-lenis-prevent>
        <NavList aria-label="App">
          {sections.map((section) => (
            <NavGroup key={section.title ?? 'studio'} title={section.title}>
              {section.items.map((item) => (
                <StudioNavLink key={item.href} item={item} active={item.matches(pathname, activeTab)} />
              ))}
            </NavGroup>
          ))}
        </NavList>
        <div className="mt-4">
          <FeedbackGiftButton />
        </div>
      </div>

      <div className="shrink-0 space-y-1.5 border-t border-mosh-line p-3">
        <CreditsCard />
        <AccountMenu />
      </div>
    </aside>
  );
}
