import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const generationConfig = defineConfig(
  'generation',
  z
    .object({
      APP_ENV: z.enum(['local', 'staging', 'production']),
      GENERATION_PROVIDERS: z.enum(['live', 'fake']).default('live'),
      GENERATION_STUCK_RUN_MINUTES: z.coerce.number().int().positive().default(15),
    })
    .refine((v) => v.GENERATION_PROVIDERS !== 'fake' || v.APP_ENV === 'local', {
      message: 'Preview providers are only available for APP_ENV=local.',
    }),
);
