'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Menu, X } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { Logo } from '@/components/mosh/logo';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { formatCredits } from '@/components/dashboard/Sidebar.utils';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { useOnboarding } from '@/providers/OnboardingContext';
import { RiotBonusChip } from './RiotBonusChip';
import { RiotMobileNav } from './RiotMobileNav';
export function StudioMobileBar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const activeTab = searchParams?.get('tab') ?? null;
  const { displayName, credits, isAdmin, accountType, preview } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const { replayOnboarding } = useOnboarding();
  const openPaywall = () => openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-(--mosh-z-nav) flex h-14 items-center justify-between gap-2 border-b border-mosh-line bg-mosh-bg/95 px-3 backdrop-blur-md lg:hidden">
        <Link href="/" className="mosh-focus pl-1 text-[27px] text-mosh-fg" aria-label="Phottly home">
          <Logo />
          {preview && (
            <span className="block text-center text-[9px] tracking-wide font-bold uppercase text-mosh-pink">
              Preview
            </span>
          )}
        </Link>
        <div className="flex items-center gap-1.5">
          <RiotBonusChip layout="chip" />
          <Button
            variant="secondary"
            size="sm"
            onClick={openPaywall}
            aria-label={`${formatCredits(credits)} credits. Open credit details`}
            className="h-10 gap-1.5 px-3"
          >
            <span aria-hidden className="size-2 rounded-full bg-mosh-primary" />
            <NumberTicker value={credits} display />
          </Button>
          <IconButton
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X /> : <Menu />}
          </IconButton>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-(--mosh-z-overlay) flex flex-col bg-mosh-bg lg:hidden">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-mosh-line px-3">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="mosh-focus pl-1 text-[27px] text-mosh-fg"
              aria-label="Phottly home"
            >
              <Logo />
              {preview && (
                <span className="block text-center text-[9px] tracking-wide font-bold uppercase text-mosh-pink">
                  Preview
                </span>
              )}
            </Link>
            <IconButton onClick={() => setOpen(false)} aria-label="Close menu">
              <X />
            </IconButton>
          </div>
          <div className="flex-1 overflow-hidden">
            <RiotMobileNav
              pathname={pathname}
              activeTab={activeTab}
              onNavigate={() => setOpen(false)}
              initials={initials}
              displayName={displayName}
              credits={credits}
              isAdmin={isAdmin}
              accountType={accountType}
              onUpgrade={() => {
                setOpen(false);
                openPaywall();
              }}
              onReplayOnboarding={replayOnboarding}
            />
          </div>
        </div>
      )}
    </>
  );
}
