import { z } from 'zod';
export const optionalSecret = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value.trim() : undefined));
export const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);
export const DEFAULT_POLL_TIMEOUT_MS = 45 * 60000;
