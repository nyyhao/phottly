'use client';
import { useAppUser } from '@/providers/AppUserContext';
import { FeedbackGiftButton } from '@/components/dashboard/FeedbackGiftButton';
import Link from 'next/link';
import { Clapperboard, Crown, EyeOff, LogOut, ScanFace, Trash2 } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { NavGroup, NavList } from '@/components/mosh/nav-list';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { SwitchRow } from '@/components/mosh/switch';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useAppPreferenceToggle } from '@/hooks/use-app-preferences';
import { useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { StudioNavLink } from './StudioNavLink';
import { getStudioNavSections } from './studio-nav';
export function RiotMobileNav({
  pathname,
  activeTab,
  onNavigate,
  initials,
  displayName,
  credits,
  isAdmin,
  accountType,
  onUpgrade,
  onReplayOnboarding,
}: {
  pathname: string;
  activeTab: string | null;
  onNavigate?: () => void;
  initials: string;
  displayName: string;
  credits: number | null | undefined;
  isAdmin: boolean;
  accountType: string;
  onUpgrade: () => void;
  onReplayOnboarding?: () => void;
}) {
  const { consentActive, requestConsent, revokeConsent } = useAiConsent();
  const [hideFailed, setHideFailed] = useAppPreferenceToggle('hideFailedGenerations');
  const { checkoutEnabled, preview } = useAppUser();
  const sections = getStudioNavSections(isAdmin, useIsModeVisible());
  return (
    <div className="flex h-full w-full flex-col bg-mosh-bg text-mosh-fg">
      <div className="px-4 pb-4 pt-4">
        <button
          type="button"
          onClick={onUpgrade}
          data-ground="pink"
          className="mosh-focus mosh-press flex w-full items-center justify-between gap-4 rounded-[26px] bg-mosh-bg px-5 py-5 text-left text-mosh-fg"
        >
          <div>
            <p className="mosh-display text-[40px] leading-none">
              <NumberTicker value={credits ?? 0} display />
            </p>
            <p className="mosh-pen mt-1 -rotate-2 text-[18px] text-mosh-pen">
              {preview ? 'preview credits' : 'credits left'}
            </p>
          </div>
          <span className="rounded-full bg-mosh-ink px-4 py-2.5 text-[12px] font-extrabold uppercase leading-none tracking-[0.06em] text-mosh-white">
            {checkoutEnabled ? 'Get more' : 'Details'}
          </span>
        </button>
      </div>

      <div className="mosh-scroll min-h-0 flex-1 overflow-y-auto px-4" data-lenis-prevent>
        <NavList aria-label="App">
          {sections.map((section) => (
            <NavGroup key={section.title ?? 'studio'} title={section.title} className="mb-1">
              {section.items.map((item) => (
                <StudioNavLink
                  key={item.href}
                  item={item}
                  active={item.matches(pathname, activeTab)}
                  onNavigate={onNavigate}
                  className="h-14 rounded-[20px] text-[15px] [&_svg:not([class*=size-])]:size-6"
                />
              ))}
            </NavGroup>
          ))}
        </NavList>
        <div className="mt-4">
          <FeedbackGiftButton onOpen={onNavigate} />
        </div>

        <div className="space-y-2 pb-6 pt-3">
          {onReplayOnboarding && (
            <Button
              variant="ghost"
              block
              onClick={() => {
                onReplayOnboarding();
                onNavigate?.();
              }}
              className="gap-2 border-2 border-dashed border-mosh-accent-text/40 text-mosh-accent-text"
            >
              <Clapperboard />
              Replay tour
            </Button>
          )}
          <Button variant="secondary" block onClick={onUpgrade}>
            <Crown />
            {checkoutEnabled ? 'Upgrade plan' : 'Credit details'}
          </Button>
          <SwitchRow
            label={
              <span className="flex items-center gap-2.5">
                <ScanFace className="size-4 shrink-0" />
                AI data processing
              </span>
            }
            checked={consentActive}
            onCheckedChange={(checked) => (checked ? void requestConsent() : void revokeConsent())}
          />
          <SwitchRow
            label={
              <span className="flex items-center gap-2.5">
                <EyeOff className="size-4 shrink-0" />
                Hide failed generations
              </span>
            }
            checked={hideFailed}
            onCheckedChange={setHideFailed}
          />
          <Button asChild variant="outline" block className="justify-start gap-3 text-mosh-danger-text">
            <Link href="/account/delete" onClick={onNavigate}>
              <Trash2 />
              Delete account
            </Link>
          </Button>
          <div className="flex items-center gap-3 rounded-[18px] bg-mosh-raised px-3 py-3 ring-1 ring-inset ring-mosh-raised-line">
            <Avatar name={displayName} fallback={initials || undefined} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-mosh-fg">{displayName}</p>
              <p className="mt-0.5 text-[12px] font-semibold capitalize text-mosh-faint">{accountType}</p>
            </div>
            <IconButton
              onClick={() => {
                window.location.href = '/logout';
              }}
              aria-label="Log out"
              variant="ghost"
            >
              <LogOut />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  );
}
