import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const revenueCatConfig = defineConfig(
  'billing.revenueCat',
  z.object({
    APP_ENV: z.enum(['local', 'staging', 'production']),
    REVENUECAT_WEBHOOK_SECRET: z.string().trim().min(1).optional(),
    REVENUECAT_ALLOW_SANDBOX: z
      .string()
      .optional()
      .transform((value) => value === 'true'),
  }),
);
