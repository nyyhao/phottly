import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { DEFAULT_POLL_TIMEOUT_MS, optionalSecret } from '../kit/config';
import { asRecord } from '../kit/http';
import { defineProviderModule } from '../kit/provider-module';
import { failedTask, outputTask, queueClient, taskIdentifier } from '../kit/queue-client';
import { waveSpeedImages, waveSpeedVideos } from './requests';

const config = defineConfig('providers.wavespeed', z.object({ WAVESPEED_API_KEY: optionalSecret }));
function prediction(payload: unknown) {
  const envelope = asRecord(payload);
  return envelope.code === 200 ? asRecord(envelope.data) : null;
}
export const waveSpeedModule = defineProviderModule({
  id: 'wavespeed',
  label: 'WaveSpeed',
  credentialEnv: ['WAVESPEED_API_KEY'],
  isConfigured: () => Boolean(config().WAVESPEED_API_KEY),
  tasks: {
    image: waveSpeedImages,
    video: waveSpeedVideos,
    pollTimeoutMs: () => DEFAULT_POLL_TIMEOUT_MS,
    createClient(deps) {
      const key = config().WAVESPEED_API_KEY;
      if (!key) throw new Error('Missing WAVESPEED_API_KEY.');
      return queueClient(
        {
          id: 'wavespeed',
          baseUrl: 'https://api.wavespeed.ai/api/v3',
          authorization: `Bearer ${key}`,
          taskId(_model, payload) {
            return taskIdentifier(prediction(payload)?.id);
          },
          async readStatus(id, get) {
            if (!taskIdentifier(id)) return failedTask();
            const data = prediction(await get(`predictions/${id}/result`));
            switch (data?.status) {
              case 'created':
              case 'pending':
              case 'processing':
              case 'queued':
              case 'running':
                return { kind: 'pending' };
              case 'completed': {
                const first = Array.isArray(data.outputs) ? data.outputs[0] : undefined;
                return outputTask(typeof first === 'string' ? first : asRecord(first).url);
              }
              case 'failed':
                return failedTask(Boolean(data.error));
              default:
                return failedTask();
            }
          },
        },
        deps,
      );
    },
  },
});
