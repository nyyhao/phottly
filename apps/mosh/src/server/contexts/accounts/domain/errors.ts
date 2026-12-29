import { AppError } from '@/server/kernel/domain/errors';
export function invalidBirthDate(reason: string, value: unknown): AppError {
  return new AppError('invalid', 'accounts.invalid_birth_date', reason, { details: { value } });
}
export function birthDateAlreadySet(): AppError {
  return new AppError(
    'conflict',
    'accounts.birth_date_already_set',
    'A birth date is already on file for this account and cannot be changed.',
  );
}
export function consentSourceReserved(source: string): AppError {
  return new AppError(
    'invalid',
    'accounts.consent_source_reserved',
    'This consent source is reserved for migrated data.',
    {
      details: { source },
    },
  );
}
