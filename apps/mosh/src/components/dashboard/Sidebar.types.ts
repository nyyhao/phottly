import type { IconComponent } from '@/components/mosh/icons';
export type NavItem = {
  label: string;
  href: string;
  icon: IconComponent;
  matches: (pathname: string, tab: string | null) => boolean;
  requiresPaidPlan?: boolean;
};
