import type { Actor, Clock } from '@/server/kernel/application/ports';
import { PLAN_CATALOG, type PlanTier } from '../domain/models/plan-catalog';
import { selectBestActiveSubscription } from '../domain/models/subscription';
import {
  isEligibleForWinback,
  WINBACK_COUPON_ID,
  WINBACK_DISCOUNT_PERCENT,
  WINBACK_DISQUALIFYING_STATUSES,
} from '../domain/models/winback';
import { isWebCreditPackId, webCreditPack, type WebCreditPackId } from '../domain/models/credit-packs';
import { unknownCreditPack } from '../domain/errors';
import { billingErrors } from './errors';
import type { IdentityPort, StripeGateway, SubscriptionRepository } from './ports';
import { latestProviderCustomerId } from './shared/subscription-lookup';
export type StartCheckoutCommand =
  | {
      readonly kind: 'credit_pack';
      readonly packId: WebCreditPackId;
      readonly successUrl: string;
      readonly cancelUrl: string;
      readonly idempotencyKey?: string;
    }
  | {
      readonly kind: 'subscription';
      readonly planTier: PlanTier;
      readonly billingCycle: 'monthly' | 'yearly';
      readonly offer?: 'winback';
      readonly successUrl: string;
      readonly cancelUrl: string;
      readonly idempotencyKey?: string;
    };
export type StartCheckoutDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly stripe: StripeGateway;
  readonly identity: IdentityPort;
  readonly clock: Clock;
};
export const makeStartCheckout =
  (deps: StartCheckoutDeps) =>
  async (
    actor: Actor,
    command: StartCheckoutCommand,
  ): Promise<{
    readonly redirectUrl: string;
  }> => {
    if (actor.kind !== 'user') throw billingErrors.actorNotUser();
    const userId = actor.userId;
    const subscriptions = await deps.subscriptions.listByUserId(userId);
    const customerId = await deps.stripe.ensureCustomer(userId, latestProviderCustomerId(subscriptions, 'stripe'));
    if (command.kind === 'credit_pack') {
      if (!isWebCreditPackId(command.packId)) throw unknownCreditPack(command.packId);
      const pack = webCreditPack(command.packId);
      return deps.stripe.createCheckoutSession({
        mode: 'credit_pack',
        userId,
        customerId,
        packId: pack.id,
        credits: pack.credits,
        priceUsd: pack.priceUsd,
        metadata: { userId, productType: 'credits', packId: pack.id },
        successUrl: command.successUrl,
        cancelUrl: command.cancelUrl,
        idempotencyKey: command.idempotencyKey,
      });
    }
    const now = deps.clock.now();
    if (selectBestActiveSubscription(subscriptions, now)) throw billingErrors.alreadySubscribed();
    let couponId: string | null = null;
    if (command.offer === 'winback') {
      if (command.billingCycle !== 'monthly') throw billingErrors.winbackIneligible('yearly_plan');
      const [accountCreatedAt, hasPriorLiveSubscription] = await Promise.all([
        deps.identity.accountCreatedAt(userId),
        deps.subscriptions.hasEverHeldStatus(userId, WINBACK_DISQUALIFYING_STATUSES),
      ]);
      const eligible = isEligibleForWinback(
        { billingCycle: command.billingCycle, accountCreatedAt, hasPriorLiveSubscription },
        now,
      );
      if (!eligible) throw billingErrors.winbackIneligible('not_eligible');
      await deps.stripe.ensureWinbackCoupon(WINBACK_COUPON_ID, WINBACK_DISCOUNT_PERCENT);
      couponId = WINBACK_COUPON_ID;
    }
    const entry = PLAN_CATALOG[command.planTier];
    return deps.stripe.createCheckoutSession({
      mode: 'subscription',
      userId,
      customerId,
      planTier: command.planTier,
      billingCycle: command.billingCycle,
      priceUsd: entry.pricing[command.billingCycle],
      couponId,
      metadata: {
        userId,
        productType: 'subscription',
        planTier: command.planTier,
        billingCycle: command.billingCycle,
      },
      successUrl: command.successUrl,
      cancelUrl: command.cancelUrl,
      idempotencyKey: command.idempotencyKey,
    });
  };
