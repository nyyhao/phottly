import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const identityConfig = defineConfig(
  'identity',
  z.object({
    GOTRUE_URL: z.url(),
    SUPABASE_JWT_SECRET: z.string().trim().min(32),
    TURNSTILE_SECRET_KEY: z.string().trim().min(1).optional(),
  }),
);
