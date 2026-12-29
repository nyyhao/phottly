export function errorMessage(error: unknown, fallback = 'Unexpected error'): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string' && error.length > 0) return error;
  return fallback;
}
