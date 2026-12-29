import { ProviderHttpFailure, requestJson } from './http';
import {
  ProviderSubmitFailed,
  ProviderSubmitRefused,
  type ProviderTaskClient,
  type ProviderTaskStatus,
} from './poll';
import type { TaskClientDeps } from './provider-module';
import { createTaskRateLimiters } from './rate-limiter';

type QueueApi = {
  id: 'fal' | 'wavespeed';
  baseUrl: string;
  authorization: string;
  taskId(model: string, payload: unknown): string | null;
  readStatus(id: string, get: (path: string) => Promise<unknown>): Promise<ProviderTaskStatus>;
};
export function taskIdentifier(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(value) ? value : null;
}
export function failedTask(refusedByProvider = false): ProviderTaskStatus {
  return {
    kind: 'failed',
    refusedByProvider,
    detail: refusedByProvider ? 'Provider declined the request.' : 'Provider task failed.',
  };
}
export function outputTask(value: unknown): ProviderTaskStatus {
  if (typeof value !== 'string' || !URL.canParse(value)) return failedTask();
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) return failedTask();
  return { kind: 'succeeded', urls: [url.href] };
}
export function queueClient(api: QueueApi, deps: TaskClientDeps): ProviderTaskClient {
  const { submitLimiter, statusLimiter } = createTaskRateLimiters(
    {
      submitBurst: 5,
      submitWindowMs: 1000,
      statusBurst: 12,
      statusPerSecond: 10,
    },
    { clock: deps.clock, sleep: deps.sleep },
  );
  const send = (path: string, body?: Record<string, unknown>) =>
    requestJson(deps.fetch, {
      url: `${api.baseUrl}/${path}`,
      method: body ? 'POST' : 'GET',
      headers: { Authorization: api.authorization },
      timeoutMs: deps.httpTimeoutMs,
      body,
    });
  const get = (path: string) => statusLimiter.schedule(() => send(path));
  return {
    provider: api.id,
    async submit(model, input) {
      if (!/^[a-z0-9_-]+(?:\/[a-z0-9][a-z0-9._-]*)+$/i.test(model))
        throw new ProviderSubmitFailed('Invalid provider model path.');
      try {
        const response = await submitLimiter.schedule(() => send(model, input));
        const id = api.taskId(model, response);
        if (!id) throw new ProviderSubmitFailed('Provider returned an invalid task ID.');
        return id;
      } catch (error) {
        if (!(error instanceof ProviderHttpFailure)) throw error;
        if (error.status === 422 || error.status === 403) throw new ProviderSubmitRefused();
        throw new ProviderSubmitFailed('Provider rejected submission.');
      }
    },
    async status(id) {
      try {
        return await api.readStatus(id, get);
      } catch (error) {
        if (!(error instanceof ProviderHttpFailure)) throw error;
        return failedTask(error.status === 422 || error.status === 403);
      }
    },
  };
}
