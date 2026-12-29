import { AppError } from '@/server/kernel/domain/errors';
export function illegalRunTransition(action: string, status: string): AppError {
  return new AppError('conflict', 'generation.illegal_run_transition', `A ${status} run cannot ${action}.`, {
    details: { action, status },
  });
}
export function illegalSlotTransition(index: number, action: string, status: string): AppError {
  return new AppError(
    'conflict',
    'generation.illegal_slot_transition',
    `Slot ${index} is ${status} and cannot ${action}.`,
    {
      details: { index, action, status },
    },
  );
}
export function corruptRun(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('internal', 'generation.corrupt_run', `Run state is inconsistent: ${reason}`, { details });
}
export function invalidRun(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'generation.invalid_run', reason, { details });
}
