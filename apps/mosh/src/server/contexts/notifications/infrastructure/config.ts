import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const notificationsConfig = defineConfig(
  'notifications',
  z.object({
    DISCORD_WEBHOOK_URL: z.url().optional(),
    EXPO_ACCESS_TOKEN: z.string().trim().min(1).optional(),
  }),
);
