import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { optionalSecret } from '../kit/config';
import { defineProviderModule } from '../kit/provider-module';
import { createReplicateGeminiTextModel, createReplicateSdkTransport } from './gemini-text-model';
export const replicateConfig = defineConfig(
  'providers.replicate',
  z.object({
    REPLICATE_API_TOKEN: optionalSecret,
    REPLICATE_GEMINI_MODEL: z.string().min(1).default('google/gemini-2.5-flash'),
  }),
);
export const replicateModule = defineProviderModule({
  id: 'replicate',
  label: 'Replicate',
  credentialEnv: ['REPLICATE_API_TOKEN'],
  isConfigured: () => replicateConfig().REPLICATE_API_TOKEN !== undefined,
  text: {
    gemini: (deps) => {
      const config = replicateConfig();
      if (!config.REPLICATE_API_TOKEN) {
        throw new Error('REPLICATE_API_TOKEN is not set; the registry only builds configured providers.');
      }
      return createReplicateGeminiTextModel(
        { model: config.REPLICATE_GEMINI_MODEL },
        {
          transport: createReplicateSdkTransport({ apiToken: config.REPLICATE_API_TOKEN }, { fetch: deps.fetch }),
        },
      );
    },
  },
});
