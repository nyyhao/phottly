import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { optionalSecret, positiveInt } from '../kit/config';
import { defineProviderModule } from '../kit/provider-module';
import { createDeepSeekTextModel } from './text-model';
export const deepseekConfig = defineConfig(
  'providers.deepseek',
  z.object({
    DEEPSEEK_API_KEY: optionalSecret,
    DEEPSEEK_BASE_URL: z.url().default('https://api.deepseek.com'),
    DEEPSEEK_MODEL: z.string().min(1).default('deepseek-chat'),
    DEEPSEEK_TIMEOUT_MS: positiveInt(12000),
    DEEPSEEK_MAX_RETRIES: z.coerce.number().int().nonnegative().default(2),
  }),
);
export const deepseekModule = defineProviderModule({
  id: 'deepseek',
  label: 'DeepSeek',
  credentialEnv: ['DEEPSEEK_API_KEY'],
  isConfigured: () => deepseekConfig().DEEPSEEK_API_KEY !== undefined,
  text: {
    deepseek: (deps) => {
      const config = deepseekConfig();
      return createDeepSeekTextModel(
        {
          apiKey: config.DEEPSEEK_API_KEY,
          baseUrl: config.DEEPSEEK_BASE_URL,
          model: config.DEEPSEEK_MODEL,
          timeoutMs: config.DEEPSEEK_TIMEOUT_MS,
          maxRetries: config.DEEPSEEK_MAX_RETRIES,
        },
        { fetch: deps.fetch },
      );
    },
  },
});
