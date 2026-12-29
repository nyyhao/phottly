import { isCurrentlyActive, type Subscription } from '../../../domain/models/subscription';
import type { Provider } from '../../../domain/vocabulary';
import type { SubscriptionRepository } from '../../ports';
export async function resolveSubscriptionByCustomer(
  subscriptions: SubscriptionRepository,
  provider: Provider,
  customerId: string,
  now: Date,
): Promise<Subscription | null> {
  const rows = await subscriptions.listByProviderCustomerId(provider, customerId);
  if (rows.length === 0) return null;
  const active = rows.find((row) => isCurrentlyActive(row, now));
  if (active) return active;
  return [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]!;
}
