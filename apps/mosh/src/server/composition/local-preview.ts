import { sql } from 'drizzle-orm';
import { toDbTransaction } from '@/server/kernel/infrastructure/db/client';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { SubscriptionRepository } from '@/server/contexts/billing/application/ports';
import { PLAN_CATALOG } from '@/server/contexts/billing/domain/models/plan-catalog';
import { dueSubscriptionGrants } from '@/server/contexts/billing/domain/models/subscription-grants';
import type { makeGrant } from '@/server/contexts/credits';
import type { AuthSession } from '@/server/contexts/identity';

export function previewEnabled(env: Readonly<Record<string, string | undefined>>) {
  if (env.PHOTTLY_LOCAL_PREVIEW !== 'true') return false;
  const loopback = (raw?: string) => {
    if (!raw) return false;
    const url = new URL(raw);
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && !url.search && !url.hash;
  };
  if (
    env.APP_ENV !== 'local' ||
    env.GENERATION_PROVIDERS !== 'fake' ||
    env.STRIPE_SECRET_KEY ||
    env.REVENUECAT_WEBHOOK_SECRET ||
    !loopback(env.DATABASE_URL) ||
    !loopback(env.GOTRUE_URL) ||
    !loopback(env.S3_ENDPOINT)
  ) {
    throw new Error('Local preview requires loopback services, simulated providers and no payment credentials.');
  }
  return true;
}

export function previewAccess(deps: {
  uow: UnitOfWork;
  clock: Clock;
  ids: IdGenerator;
  subscriptions: SubscriptionRepository;
  grant: ReturnType<typeof makeGrant>;
}) {
  const enabled = previewEnabled(process.env);
  async function provision(userId: UserId) {
    await deps.uow.run(async (tx) => {
      await toDbTransaction(tx).execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${userId},1))`);
      if ((await deps.subscriptions.listByUserId(userId, tx)).length) return;
      const now = deps.clock.now();
      const end = new Date(now);
      end.setUTCFullYear(end.getUTCFullYear() + 1);
      const subscription = await deps.subscriptions.insert(tx, {
        id: deps.ids.newId(),
        userId,
        provider: 'manual',
        providerSubscriptionId: null,
        providerCustomerId: null,
        providerProductId: null,
        grantedBy: null,
        store: null,
        planTier: 'maison',
        billingCycle: 'yearly',
        monthlyCredits: PLAN_CATALOG.maison.monthlyCredits,
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: end,
        cancelAtPeriodEnd: true,
        canceledAt: null,
        environment: 'sandbox',
        originalTransactionId: null,
      });
      const grant = dueSubscriptionGrants(subscription, now)[0]!;
      await deps.grant(
        {
          userId,
          amount: grant.credits,
          reason: 'subscription_grant',
          reference: { type: 'subscription_period', id: grant.grantKey },
          idempotencyKey: grant.grantKey,
        },
        tx,
      );
    });
  }
  return <T>(authenticate: (input: T) => Promise<AuthSession>) =>
    enabled
      ? async (input: T) => {
          const session = await authenticate(input);
          await provision(session.userId);
          return session;
        }
      : authenticate;
}
