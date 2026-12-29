import { isCurrentlyActive, type Subscription } from '../../../domain/models/subscription';
import type { Provider } from '../../../domain/vocabulary';
export function hasActiveOtherProviderSubscription(
  subscriptions: readonly Subscription[],
  provider: Provider,
  now: Date,
): boolean {
  return subscriptions.some(
    (subscription) => subscription.provider !== provider && isCurrentlyActive(subscription, now),
  );
}
