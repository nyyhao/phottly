import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { DEFAULT_POLL_TIMEOUT_MS, optionalSecret, positiveInt } from '../kit/config';
import { defineProviderModule } from '../kit/provider-module';
import { createTaskRateLimiters } from '../kit/rate-limiter';
import { createPoyoGeminiTextModel } from './gemini-text-model';
import { POYO_IMAGE_REQUESTS } from './image-requests';
import { createPoyoTaskClient } from './task-client';
import { POYO_VIDEO_REQUESTS } from './video-requests';
export const poyoConfig = defineConfig(
  'providers.poyo',
  z.object({
    POYO_API_KEY: optionalSecret,
    POYO_BASE_URL: z.url().default('https://api.poyo.ai'),
    POYO_POLL_TIMEOUT_MS: positiveInt(DEFAULT_POLL_TIMEOUT_MS),
    POYO_CREATE_TASK_BURST_LIMIT: positiveInt(20),
    POYO_CREATE_TASK_WINDOW_MS: positiveInt(10000),
    POYO_STATUS_BURST_LIMIT: positiveInt(40),
    POYO_STATUS_REQUESTS_PER_SECOND: positiveInt(20),
    POYO_GEMINI_BASE_URL: z.url().default('https://api.poyo.ai'),
    POYO_GEMINI_MODEL: z.string().min(1).default('gemini-3-flash-preview'),
    POYO_GEMINI_TIMEOUT_MS: positiveInt(180000),
  }),
);
function apiKey(): string {
  const key = poyoConfig().POYO_API_KEY;
  if (!key) throw new Error('POYO_API_KEY is not set; the registry only builds configured providers.');
  return key;
}
export const poyoModule = defineProviderModule({
  id: 'poyo',
  label: 'PoYo',
  credentialEnv: ['POYO_API_KEY'],
  isConfigured: () => poyoConfig().POYO_API_KEY !== undefined,
  tasks: {
    createClient(deps) {
      const config = poyoConfig();
      return createPoyoTaskClient({
        apiKey: apiKey(),
        baseUrl: config.POYO_BASE_URL,
        fetch: deps.fetch,
        submitTimeoutMs: deps.httpTimeoutMs,
        statusTimeoutMs: deps.httpTimeoutMs,
        ...createTaskRateLimiters(
          {
            submitBurst: config.POYO_CREATE_TASK_BURST_LIMIT,
            submitWindowMs: config.POYO_CREATE_TASK_WINDOW_MS,
            statusBurst: config.POYO_STATUS_BURST_LIMIT,
            statusPerSecond: config.POYO_STATUS_REQUESTS_PER_SECOND,
          },
          { clock: deps.clock, sleep: deps.sleep },
        ),
      });
    },
    pollTimeoutMs: () => poyoConfig().POYO_POLL_TIMEOUT_MS,
    image: POYO_IMAGE_REQUESTS,
    video: POYO_VIDEO_REQUESTS,
  },
  text: {
    gemini: (deps) => {
      const config = poyoConfig();
      return createPoyoGeminiTextModel(
        {
          apiKey: apiKey(),
          baseUrl: config.POYO_GEMINI_BASE_URL,
          model: config.POYO_GEMINI_MODEL,
          timeoutMs: config.POYO_GEMINI_TIMEOUT_MS,
        },
        { fetch: deps.fetch, lookup: deps.lookup },
      );
    },
  },
});
