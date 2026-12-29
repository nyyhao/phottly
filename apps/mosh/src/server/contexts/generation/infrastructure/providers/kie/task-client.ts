import { asRecord, nonEmptyString, ProviderHttpFailure, requestJson, type FetchLike } from '../kit/http';
import { ProviderSubmitFailed, type ProviderTaskClient, type ProviderTaskStatus } from '../kit/poll';
import type { RateLimiter } from '../kit/rate-limiter';
export type KieClientOptions = {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly fetch: FetchLike;
  readonly submitTimeoutMs: number;
  readonly statusTimeoutMs: number;
  readonly submitLimiter: RateLimiter;
  readonly statusLimiter: RateLimiter;
};
export function createKieTaskClient(options: KieClientOptions): ProviderTaskClient {
  const authHeader = { Authorization: `Bearer ${options.apiKey}` };
  return {
    provider: 'kie',
    async submit(model, input) {
      let payload: unknown;
      try {
        payload = await options.submitLimiter.schedule(() =>
          requestJson(options.fetch, {
            url: `${options.baseUrl}/createTask`,
            body: { model, input },
            headers: authHeader,
            timeoutMs: options.submitTimeoutMs,
          }),
        );
      } catch (error) {
        if (error instanceof ProviderHttpFailure) {
          throw new ProviderSubmitFailed('Kie task creation failed.', { cause: error.detail });
        }
        throw error;
      }
      const root = asRecord(payload);
      const responseCode = typeof root.code === 'number' ? root.code : 200;
      if (responseCode !== 200) {
        throw new ProviderSubmitFailed('Kie task creation failed.', {
          cause: nonEmptyString(root.msg) ?? 'Kie returned an error response',
        });
      }
      const taskPayload = parseKieTaskPayload(root.data);
      const taskId =
        nonEmptyString(taskPayload?.taskId) ??
        nonEmptyString(taskPayload?.task_id) ??
        nonEmptyString(root.taskId) ??
        nonEmptyString(root.task_id);
      if (!taskId) {
        throw new ProviderSubmitFailed('Kie did not return a task id.');
      }
      return taskId;
    },
    async status(taskId): Promise<ProviderTaskStatus> {
      let payload: unknown;
      try {
        payload = await options.statusLimiter.schedule(() =>
          requestJson(options.fetch, {
            url: `${options.baseUrl}/recordInfo?taskId=${encodeURIComponent(taskId)}`,
            method: 'GET',
            headers: authHeader,
            timeoutMs: options.statusTimeoutMs,
          }),
        );
      } catch (error) {
        if (error instanceof ProviderHttpFailure) {
          return { kind: 'failed', detail: 'Kie status check failed.', refusedByProvider: false };
        }
        throw error;
      }
      const data = asRecord(asRecord(payload).data);
      if (data.state === 'success') {
        const urls = extractKieResultUrls(data);
        if (urls.length === 0) {
          return {
            kind: 'failed',
            detail: 'Kie reported success without any output URL.',
            refusedByProvider: false,
          };
        }
        return { kind: 'succeeded', urls };
      }
      if (data.state === 'fail') {
        const detail =
          nonEmptyString(data.failMsg) ?? nonEmptyString(asRecord(payload).msg) ?? 'Kie generation failed.';
        return { kind: 'failed', detail, refusedByProvider: false };
      }
      return { kind: 'pending' };
    },
  };
}
type KieTaskPayload = {
  readonly taskId?: unknown;
  readonly task_id?: unknown;
};
function parseKieTaskPayload(data: unknown): KieTaskPayload | null {
  if (!data) return null;
  if (typeof data === 'string') {
    try {
      const parsed: unknown = JSON.parse(data);
      return typeof parsed === 'object' && parsed !== null ? (parsed as KieTaskPayload) : null;
    } catch {
      return null;
    }
  }
  return typeof data === 'object' ? (data as KieTaskPayload) : null;
}
function parseResultUrls(raw: unknown): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const urls = asRecord(parsed).resultUrls;
    return Array.isArray(urls)
      ? urls.filter((url): url is string => typeof url === 'string' && url.length > 0)
      : [];
  } catch {
    return [];
  }
}
function extractKieResultUrls(data: Record<string, unknown>): string[] {
  const direct = Array.isArray(data.resultUrls)
    ? data.resultUrls.filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];
  if (direct.length > 0) return direct;
  return parseResultUrls(data.resultJson ?? data.result_json);
}
