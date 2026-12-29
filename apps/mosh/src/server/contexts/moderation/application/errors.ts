import { AppError } from '@/server/kernel/domain/errors';
import type { Violation } from '../domain/violation';
export const moderationErrors = {
  actorNotUser: () =>
    new AppError('forbidden', 'moderation.actor_not_user', 'This action is taken on behalf of a signed-in user.'),
  adminOnly: () => new AppError('forbidden', 'moderation.admin_only', 'This is only available to admins.'),
  classifierUnavailable: (classifier: string, cause?: unknown) =>
    new AppError(
      'unavailable',
      'moderation.classifier_unavailable',
      'Safety checks are temporarily unavailable. Try again shortly.',
      {
        details: { classifier },
        cause,
      },
    ),
  blocked: (violation: Violation) =>
    new AppError('forbidden', 'moderation.blocked', 'This request was blocked by our content policy.', {
      details: { category: violation.category, severity: violation.severity, reason: violation.reason },
    }),
  suspended: (statement: string, details: Record<string, unknown>) =>
    new AppError('forbidden', 'moderation.suspended', statement, { details }),
  identityBlocked: (statement: string, details: Record<string, unknown>) =>
    new AppError('forbidden', 'moderation.identity_blocked', statement, { details }),
  reportNotFound: () =>
    new AppError('not_found', 'moderation.report_not_found', 'This report could not be found.'),
  reportAlreadyResolved: (status: string) =>
    new AppError(
      'conflict',
      'moderation.report_already_resolved',
      `This report was already resolved (${status}).`,
      {
        details: { status },
      },
    ),
  reportRefundClaimedConcurrently: () =>
    new AppError(
      'conflict',
      'moderation.report_resolved_concurrently',
      'This report was just resolved by someone else.',
    ),
  invalidRefundAmount: () =>
    new AppError('invalid', 'moderation.invalid_refund_amount', 'Enter how many credits to refund.'),
  removalRequestsRateLimited: (retryAfterSeconds: number) =>
    new AppError(
      'rate_limited',
      'moderation.removal_requests_rate_limited',
      'Too many removal requests from your network. Try again later.',
      { details: { retryAfterSeconds } },
    ),
  humanVerificationFailed: () =>
    new AppError(
      'forbidden',
      'moderation.human_verification_failed',
      'We could not confirm the request came from a person. Complete the check again and resubmit.',
    ),
};
