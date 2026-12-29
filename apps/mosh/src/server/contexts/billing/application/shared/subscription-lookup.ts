import type { Subscription } from '../../domain/models/subscription';
import type { Provider } from '../../domain/vocabulary';
export function latestProviderCustomerId(
  subscriptions: readonly Subscription[],
  provider: Provider,
): string | null {
  const matching = subscriptions
    .filter((subscription) => subscription.provider === provider && subscription.providerCustomerId !== null)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return matching[0]?.providerCustomerId ?? null;
}
