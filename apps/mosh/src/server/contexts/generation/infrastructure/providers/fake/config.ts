import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const fakeProvidersConfig = defineConfig(
  'generation.fakeProviders',
  z.object({
    FAKE_PROVIDER_DELAY_MS: z.coerce.number().int().nonnegative().default(300),
  }),
);
