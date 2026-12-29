import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { DEFAULT_POLL_TIMEOUT_MS, optionalSecret, positiveInt } from '../kit/config';
import { defineProviderModule } from '../kit/provider-module';
import { createTaskRateLimiters } from '../kit/rate-limiter';
import { KIE_IMAGE_REQUESTS } from './image-requests';
import { createKieTaskClient } from './task-client';
import { KIE_VIDEO_REQUESTS } from './video-requests';
export const kieConfig = defineConfig(
  'providers.kie',
  z.object({
    KIE_API_KEY: optionalSecret,
    KIE_BASE_URL: z.url().default('https://api.kie.ai/api/v1/jobs'),
    KIE_POLL_TIMEOUT_MS: positiveInt(DEFAULT_POLL_TIMEOUT_MS),
    KIE_CREATE_TASK_BURST_LIMIT: positiveInt(20),
    KIE_CREATE_TASK_WINDOW_MS: positiveInt(10000),
    KIE_RECORD_INFO_BURST_LIMIT: positiveInt(40),
    KIE_RECORD_INFO_REQUESTS_PER_SECOND: positiveInt(20),
  }),
);
export const kieModule = defineProviderModule({
  id: 'kie',
  label: 'Kie',
  credentialEnv: ['KIE_API_KEY'],
  isConfigured: () => kieConfig().KIE_API_KEY !== undefined,
  tasks: {
    createClient(deps) {
      const config = kieConfig();
      if (!config.KIE_API_KEY)
        throw new Error('KIE_API_KEY is not set; the registry only builds configured providers.');
      return createKieTaskClient({
        apiKey: config.KIE_API_KEY,
        baseUrl: config.KIE_BASE_URL,
        fetch: deps.fetch,
        submitTimeoutMs: deps.httpTimeoutMs,
        statusTimeoutMs: deps.httpTimeoutMs,
        ...createTaskRateLimiters(
          {
            submitBurst: config.KIE_CREATE_TASK_BURST_LIMIT,
            submitWindowMs: config.KIE_CREATE_TASK_WINDOW_MS,
            statusBurst: config.KIE_RECORD_INFO_BURST_LIMIT,
            statusPerSecond: config.KIE_RECORD_INFO_REQUESTS_PER_SECOND,
          },
          { clock: deps.clock, sleep: deps.sleep },
        ),
      });
    },
    pollTimeoutMs: () => kieConfig().KIE_POLL_TIMEOUT_MS,
    image: KIE_IMAGE_REQUESTS,
    video: KIE_VIDEO_REQUESTS,
  },
});
