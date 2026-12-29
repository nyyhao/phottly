import { asRecord, nonEmptyString, ProviderHttpFailure, requestJson, type FetchLike } from '../kit/http';
import { ProviderSubmitFailed, type ProviderTaskClient, type ProviderTaskStatus } from '../kit/poll';
import type { RateLimiter } from '../kit/rate-limiter';
export type PoyoClientOptions = {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly fetch: FetchLike;
  readonly submitTimeoutMs: number;
  readonly statusTimeoutMs: number;
  readonly submitLimiter: RateLimiter;
  readonly statusLimiter: RateLimiter;
};
export function createPoyoTaskClient(options: PoyoClientOptions): ProviderTaskClient {
  const authHeader = { Authorization: `Bearer ${options.apiKey}` };
  return {
    provider: 'poyo',
    async submit(model, input) {
      let payload: unknown;
      try {
        payload = await options.submitLimiter.schedule(() =>
          requestJson(options.fetch, {
            url: `${options.baseUrl}/api/generate/submit`,
            body: { model, input },
            headers: authHeader,
            timeoutMs: options.submitTimeoutMs,
          }),
        );
      } catch (error) {
        if (error instanceof ProviderHttpFailure) {
          throw new ProviderSubmitFailed('PoYo task creation failed.', { cause: error.detail });
        }
        throw error;
      }
      const root = asRecord(payload);
      const responseCode = typeof root.code === 'number' ? root.code : 200;
      if (responseCode !== 200) {
        throw new ProviderSubmitFailed('PoYo task creation failed.', {
          cause: providerErrorMessage(payload, 'PoYo returned an error response'),
        });
      }
      const data = asRecord(root.data);
      const taskId =
        nonEmptyString(data.task_id) ??
        nonEmptyString(data.taskId) ??
        nonEmptyString(root.task_id) ??
        nonEmptyString(root.taskId);
      if (!taskId) {
        throw new ProviderSubmitFailed('PoYo did not return a task id.');
      }
      return taskId;
    },
    async status(taskId): Promise<ProviderTaskStatus> {
      let payload: unknown;
      try {
        payload = await options.statusLimiter.schedule(() =>
          requestJson(options.fetch, {
            url: `${options.baseUrl}/api/generate/status/${encodeURIComponent(taskId)}`,
            method: 'GET',
            headers: authHeader,
            timeoutMs: options.statusTimeoutMs,
          }),
        );
      } catch (error) {
        if (error instanceof ProviderHttpFailure) {
          return { kind: 'failed', detail: 'PoYo status check failed.', refusedByProvider: false };
        }
        throw error;
      }
      const root = asRecord(payload);
      const responseCode = typeof root.code === 'number' ? root.code : 200;
      if (responseCode !== 200) {
        return {
          kind: 'failed',
          detail: providerErrorMessage(payload, 'PoYo returned an error response'),
          refusedByProvider: false,
        };
      }
      const data = asRecord(root.data);
      if (data.status === 'finished') {
        const urls = extractPoyoUrls(data);
        if (urls.length === 0) {
          return {
            kind: 'failed',
            detail: 'PoYo reported success without any output URL.',
            refusedByProvider: false,
          };
        }
        return { kind: 'succeeded', urls };
      }
      if (data.status === 'failed') {
        const detail = nonEmptyString(data.error_message) ?? 'PoYo generation failed.';
        return { kind: 'failed', detail, refusedByProvider: false };
      }
      return { kind: 'pending' };
    },
  };
}
function providerErrorMessage(payload: unknown, fallback: string): string {
  const root = asRecord(payload);
  const error = asRecord(root.error);
  return (
    nonEmptyString(error.message) ??
    nonEmptyString(root.msg) ??
    nonEmptyString(root.message) ??
    nonEmptyString(root.detail) ??
    fallback
  );
}
function extractPoyoUrls(data: Record<string, unknown>): string[] {
  const files = data.files;
  if (!Array.isArray(files)) return [];
  return files
    .map((file) => nonEmptyString(asRecord(file).file_url) ?? nonEmptyString(asRecord(file).url))
    .filter((url): url is string => url !== undefined);
}
