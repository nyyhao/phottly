import { AppError } from '@/server/kernel/domain/errors';
export function invalidPersona(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'personas.invalid_persona', reason, { details });
}
export function invalidPersonaImage(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'personas.invalid_persona_image', reason, { details });
}
