import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const moderationConfig = defineConfig(
  'moderation',
  z
    .object({
      MODERATION_HMAC_SECRET: z.string().trim().min(32),
      PHOTTLY_MODERATION_URL: z
        .url({ protocol: /^https$/ })
        .refine((url) => {
          const parsed = new URL(url);
          return !parsed.username && !parsed.password && !parsed.hash;
        })
        .optional(),
      PHOTTLY_MODERATION_KEY: z.string().trim().min(1).optional(),
    })
    .refine((value) => !value.PHOTTLY_MODERATION_KEY || value.PHOTTLY_MODERATION_URL, {
      message: 'Set PHOTTLY_MODERATION_URL when supplying a moderation key.',
    }),
);
