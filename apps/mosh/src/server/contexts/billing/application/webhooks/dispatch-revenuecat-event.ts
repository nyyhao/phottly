import {
  makeHandleConsumablePurchase,
  type HandleConsumablePurchaseDeps,
} from './revenuecat/handle-consumable-purchase';
import { makeHandleRefund, type HandleRefundDeps } from './revenuecat/handle-refund';
import {
  makeHandleSubscriptionEvent,
  type HandleSubscriptionEventDeps,
} from './revenuecat/handle-subscription-event';
import { makeHandleTransfer, type HandleTransferDeps } from './revenuecat/handle-transfer';
import { errorMessage } from './shared/error-message';
import type { RevenueCatGateway, WebhookEventRepository } from '../ports';
export type HandleRevenueCatEventDeps = HandleConsumablePurchaseDeps &
  HandleSubscriptionEventDeps &
  HandleRefundDeps &
  HandleTransferDeps & {
    readonly revenueCat: RevenueCatGateway;
    readonly webhookEvents: WebhookEventRepository;
    readonly allowSandbox: boolean;
  };
const STALE_PROCESSING_MS = 15 * 60 * 1000;
export type HandleRevenueCatEventResult = {
  readonly handled: boolean;
  readonly duplicate: boolean;
  readonly ignoredSandbox: boolean;
};
export const makeHandleRevenueCatEvent = (deps: HandleRevenueCatEventDeps) => {
  const handleConsumablePurchase = makeHandleConsumablePurchase(deps);
  const handleSubscriptionEvent = makeHandleSubscriptionEvent(deps);
  const handleRefund = makeHandleRefund(deps);
  const handleTransfer = makeHandleTransfer(deps);
  return async (rawBody: string, authorizationHeader: string | null): Promise<HandleRevenueCatEventResult> => {
    const event = deps.revenueCat.verifyWebhookEvent(rawBody, authorizationHeader, deps.allowSandbox);
    if (!event) return { handled: false, duplicate: false, ignoredSandbox: true };
    const claim = await deps.webhookEvents.claim(
      'revenuecat',
      event.eventId,
      event.eventType,
      event.livemode,
      event.body,
      STALE_PROCESSING_MS,
    );
    if (claim === 'duplicate') return { handled: false, duplicate: true, ignoredSandbox: false };
    try {
      const { body } = event;
      switch (body.kind) {
        case 'ignored':
          break;
        case 'consumable_purchase':
          await handleConsumablePurchase(body.data);
          break;
        case 'subscription_event':
          await handleSubscriptionEvent(body.eventType, body.data);
          break;
        case 'refund':
          await handleRefund(body.data);
          break;
        case 'transfer':
          await handleTransfer(body.data);
          break;
      }
      await deps.webhookEvents.markProcessed('revenuecat', event.eventId);
      return { handled: true, duplicate: false, ignoredSandbox: false };
    } catch (error) {
      await deps.webhookEvents.markFailed('revenuecat', event.eventId, errorMessage(error));
      throw error;
    }
  };
};
