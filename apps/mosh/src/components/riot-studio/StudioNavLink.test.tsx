import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Aperture } from '@/components/mosh/icons';
import type { NavItem } from '@/components/dashboard/Sidebar.types';
import { StudioNavLink } from './StudioNavLink';
const user = { isAdmin: false, hasActiveSubscription: false, credits: 120 };
const openCreditPaywall = vi.fn();
vi.mock('@/providers/AppUserContext', () => ({ useAppUser: () => user }));
vi.mock('@/providers/CreditPaywallContext', () => ({ useCreditPaywall: () => ({ openCreditPaywall }) }));
const paidItem: NavItem = {
  label: 'UltraReal Selfies',
  href: '/app/ultrareal',
  icon: Aperture,
  matches: () => false,
  requiresPaidPlan: true,
};
describe('StudioNavLink', () => {
  beforeEach(() => {
    Object.assign(user, { isAdmin: false, hasActiveSubscription: false });
    openCreditPaywall.mockClear();
  });
  it('shows a paid mode locked without a plan, opening the plans instead of the screen', () => {
    const onNavigate = vi.fn();
    render(<StudioNavLink item={paidItem} active={false} onNavigate={onNavigate} />);
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'UltraReal Selfies (needs a plan)' }));
    expect(openCreditPaywall).toHaveBeenCalledWith({ requiredCredits: 0, currentCredits: 120 });
    expect(onNavigate).toHaveBeenCalled();
  });
  it.each([
    ['a paid plan', { hasActiveSubscription: true }],
    ['an admin', { isAdmin: true }],
  ])('links straight to the screen for %s', (_, patch) => {
    Object.assign(user, patch);
    render(<StudioNavLink item={paidItem} active={false} />);
    expect(screen.getByRole('link', { name: 'UltraReal Selfies' })).toHaveAttribute('href', '/app/ultrareal');
  });
  it('never locks a mode that needs no plan', () => {
    render(<StudioNavLink item={{ ...paidItem, requiresPaidPlan: false }} active={false} />);
    expect(screen.getByRole('link', { name: 'UltraReal Selfies' })).toBeInTheDocument();
  });
});
