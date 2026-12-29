import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
export function invalidMovement(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'credits.invalid_movement', reason, { details });
}
export function insufficientBalance(userId: UserId, balance: number, delta: number): AppError {
  return new AppError('payment_required', 'credits.insufficient', 'Not enough credits for this.', {
    details: { userId, balance, requested: Math.abs(delta) },
  });
}
