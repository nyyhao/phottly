import { AppError } from '@/server/kernel/domain/errors';
export const billingErrors = {
  actorNotUser: () =>
    new AppError('forbidden', 'billing.actor_not_user', 'This action is performed on behalf of a signed-in user.'),
  adminRequired: () =>
    new AppError('forbidden', 'billing.admin_required', 'This action is only available to admins.'),
  summaryForbidden: () =>
    new AppError('forbidden', 'billing.summary_forbidden', 'You may only see your own billing details.'),
  alreadySubscribed: () =>
    new AppError('invalid', 'billing.already_subscribed', 'You already have an active subscription.'),
  winbackIneligible: (reason: string) =>
    new AppError('invalid', 'billing.winback_ineligible', 'This offer is not available on your account.', {
      details: { reason },
    }),
  invalidWebhookSignature: (provider: string) =>
    new AppError(
      'unauthenticated',
      'billing.invalid_webhook_signature',
      `Invalid ${provider} webhook signature.`,
      {
        details: { provider },
      },
    ),
  noBillingAccount: () =>
    new AppError('not_found', 'billing.no_billing_account', 'No billing account was found for this user.'),
  subscriptionNotFound: (id: string) =>
    new AppError('not_found', 'billing.subscription_not_found', 'That subscription does not exist.', {
      details: { id },
    }),
};
