import { DialogHeader, DialogTitle } from '@/components/mosh/dialog';
interface CreditPaywallModalHeaderProps {
  activeSubscription: {
    plan: string;
    interval: 'monthly' | 'yearly';
    currentPeriodEnd: string;
    cancelAtPeriodEnd?: boolean;
  } | null;
}
export function CreditPaywallModalHeader({ activeSubscription }: CreditPaywallModalHeaderProps) {
  return (
    <DialogHeader kicker={activeSubscription ? 'Your plan' : 'Unlock more'}>
      <DialogTitle>{activeSubscription ? 'Manage your plan' : 'Choose your plan'}</DialogTitle>
    </DialogHeader>
  );
}
