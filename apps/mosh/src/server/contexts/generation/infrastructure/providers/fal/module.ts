import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
import { DEFAULT_POLL_TIMEOUT_MS, optionalSecret } from '../kit/config';
import { asRecord } from '../kit/http';
import { defineProviderModule } from '../kit/provider-module';
import { failedTask, outputTask, queueClient, taskIdentifier } from '../kit/queue-client';
import { falImages, falVideos } from './requests';

const config = defineConfig('providers.fal', z.object({ FAL_KEY: optionalSecret }));
export const falModule = defineProviderModule({
  id: 'fal',
  label: 'fal',
  credentialEnv: ['FAL_KEY'],
  isConfigured: () => Boolean(config().FAL_KEY),
  tasks: {
    image: falImages,
    video: falVideos,
    pollTimeoutMs: () => DEFAULT_POLL_TIMEOUT_MS,
    createClient(deps) {
      const key = config().FAL_KEY;
      if (!key) throw new Error('Missing FAL_KEY.');
      return queueClient(
        {
          id: 'fal',
          baseUrl: 'https://queue.fal.run',
          authorization: `Key ${key}`,
          taskId(model, response) {
            const id = taskIdentifier(asRecord(response).request_id);
            const [owner, app] = model.split('/');
            return id ? `${owner}/${app}/requests/${id}` : null;
          },
          async readStatus(path, get) {
            if (!/^[a-z0-9_-]+\/[a-z0-9][a-z0-9._-]*\/requests\/[a-z0-9_-]{1,200}$/i.test(path))
              return failedTask();
            const status = asRecord(await get(path + '/status'));
            if (status.status === 'IN_QUEUE' || status.status === 'IN_PROGRESS') return { kind: 'pending' };
            if (status.status !== 'COMPLETED' || status.error) return failedTask(Boolean(status.error));
            const data = asRecord(await get(path));
            if (data.error) return failedTask(true);
            const image = Array.isArray(data.images) ? data.images[0] : data.image;
            return outputTask(asRecord(image).url ?? asRecord(data.video).url);
          },
        },
        deps,
      );
    },
  },
});
