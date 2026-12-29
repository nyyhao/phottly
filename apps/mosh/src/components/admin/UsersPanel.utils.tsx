import type { AdminUserView } from './types';
import { Badge } from '@/components/mosh/badge';
export function planLabel(user: AdminUserView) {
  if (user.subscriptionPlan) {
    return user.subscriptionPlan;
  }
  return user.hasActiveSubscription ? 'subscribed' : 'free';
}
export function banBadge(user: AdminUserView) {
  if (user.isBanned) {
    return <Badge variant="danger">Banned</Badge>;
  }
  if (user.suspension) {
    return <Badge variant="warn">Suspended</Badge>;
  }
  return <Badge variant="soft">Active</Badge>;
}
