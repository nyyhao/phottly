export type AppErrorKind =
  | 'invalid'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'payment_required'
  | 'rate_limited'
  | 'unavailable'
  | 'internal';
export type AppErrorOptions = {
  details?: Record<string, unknown>;
  cause?: unknown;
};
export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly code: string;
  readonly details: Record<string, unknown> | undefined;
  constructor(kind: AppErrorKind, code: string, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AppError';
    this.kind = kind;
    this.code = code;
    this.details = options.details;
  }
}
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
export function isRetryable(error: unknown): boolean {
  return isAppError(error) && (error.kind === 'unavailable' || error.kind === 'rate_limited');
}
