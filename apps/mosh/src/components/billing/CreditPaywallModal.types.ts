import type { SubscriptionPlanId } from '@/config/subscription-plans';
export type CreditPaywallModalProps = {
  isOpen?: boolean;
  onClose?: () => void;
  initialPlanId?: SubscriptionPlanId;
};
