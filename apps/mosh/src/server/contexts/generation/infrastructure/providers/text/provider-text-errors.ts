import { AppError } from '@/server/kernel/domain/errors';
export const providerTextErrors = {
  unavailable: (provider: string, message: string, cause?: unknown) =>
    new AppError('unavailable', `provider.${provider}_unavailable`, message, { cause }),
  rateLimited: (provider: string, message: string, retryAfterMs: number | undefined, cause?: unknown) =>
    new AppError('rate_limited', `provider.${provider}_rate_limited`, message, {
      details: retryAfterMs === undefined ? undefined : { retryAfterMs },
      cause,
    }),
  contentRefused: (message: string, details?: Record<string, unknown>) =>
    new AppError('invalid', 'provider.content_refused', message, { details }),
  textFailed: (message: string, cause?: unknown) =>
    new AppError('internal', 'provider.text_failed', message, { cause }),
  imagesUnsupported: (provider: string) =>
    new AppError('internal', 'provider.images_unsupported', `${provider} does not support image inputs.`),
};
