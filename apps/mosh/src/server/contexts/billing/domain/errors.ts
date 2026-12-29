import { AppError } from '@/server/kernel/domain/errors';
export function unknownPlanTier(value: string): AppError {
  return new AppError('invalid', 'billing.unknown_plan_tier', `"${value}" is not a known plan tier.`, {
    details: { value },
  });
}
export function unknownCreditPack(id: string): AppError {
  return new AppError('invalid', 'billing.unknown_credit_pack', `"${id}" is not a known credit pack.`, {
    details: { id },
  });
}
export function malformedWebhookPayload(provider: string, reason: string): AppError {
  return new AppError(
    'invalid',
    'billing.malformed_webhook_payload',
    `Malformed ${provider} webhook payload: ${reason}`,
    {
      details: { provider, reason },
    },
  );
}
export function alreadyRecorded(kind: 'purchase' | 'refund'): AppError {
  return new AppError('conflict', `billing.${kind}_already_recorded`, `This ${kind} was already recorded.`);
}
