import { AppError } from '@/server/kernel/domain/errors';
export function invalidFeedback(reason: string, message: string): AppError {
  return new AppError('invalid', `rewards.${reason}`, message, { details: { reason } });
}
