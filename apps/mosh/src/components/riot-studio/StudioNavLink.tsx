'use client';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Lock } from '@/components/mosh/icons';
import type { NavItem as StudioNavItem } from '@/components/dashboard/Sidebar.types';
import { NavItem } from '@/components/mosh/nav-list';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { cn } from '@/lib/utils';
export function useCanUsePaidModes(): boolean {
  const { isAdmin, hasActiveSubscription } = useAppUser();
  return isAdmin || hasActiveSubscription;
}
export function StudioNavLink({
  item,
  active,
  onNavigate,
  className,
}: {
  item: StudioNavItem;
  active: boolean;
  onNavigate?: () => void;
  className?: ComponentProps<typeof NavItem>['className'];
}) {
  const canUsePaidModes = useCanUsePaidModes();
  const { credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const Icon = item.icon;
  if (item.requiresPaidPlan && !canUsePaidModes) {
    return (
      <NavItem
        icon={<Icon />}
        badge={<Lock className="size-3.5" aria-hidden />}
        aria-label={`${item.label} (needs a plan)`}
        onClick={() => {
          onNavigate?.();
          openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
        }}
        className={cn('text-mosh-faint opacity-70 hover:opacity-100', className)}
      >
        {item.label}
      </NavItem>
    );
  }
  return (
    <NavItem asChild active={active} icon={<Icon />} onClick={onNavigate} className={className}>
      <Link href={item.href}>{item.label}</Link>
    </NavItem>
  );
}
