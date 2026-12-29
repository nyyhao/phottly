import { readBytesWithCap } from '../../net/ssrf-safe-fetch';
import { AppError } from '@/server/kernel/domain/errors';
export type FetchLike = typeof fetch;
export type HttpRequest = {
  readonly url: string;
  readonly method?: 'GET' | 'POST';
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
};
export class ProviderHttpFailure extends Error {
  readonly status?: number;
  readonly detail: string;
  constructor(detail: string, options: { status?: number; cause?: unknown } = {}) {
    super('Provider HTTP request failed');
    this.name = 'ProviderHttpFailure';
    this.detail = detail;
    this.status = options.status;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}
export async function requestJson(fetchImpl: FetchLike, request: HttpRequest): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), request.timeoutMs);
  const onExternalAbort = () => controller.abort();
  request.signal?.addEventListener('abort', onExternalAbort);
  try {
    return await sendJson(fetchImpl, request, controller.signal);
  } finally {
    clearTimeout(timeout);
    request.signal?.removeEventListener(`abort`, onExternalAbort);
  }
}
async function sendJson(fetchImpl: FetchLike, request: HttpRequest, signal: AbortSignal) {
  let response: Response;
  try {
    response = await fetchImpl(request.url, {
      method: request.method ?? 'POST',
      headers:
        request.body === undefined ? request.headers : { 'Content-Type': 'application/json', ...request.headers },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal,
      redirect: 'error',
    });
  } catch (error) {
    throw new AppError('unavailable', 'providers.http.network_error', 'The provider could not be reached.', {
      cause: error,
    });
  }
  if (response.status === 429) {
    throw new AppError('rate_limited', 'providers.http.rate_limited', 'The provider is rate limiting requests.', {
      cause: await readTextSafely(response),
    });
  }
  if (response.status >= 500) {
    throw new AppError('unavailable', 'providers.http.server_error', 'The provider is temporarily unavailable.', {
      cause: await readTextSafely(response),
    });
  }
  if (!response.ok) {
    throw new ProviderHttpFailure(`Provider returned ${response.status}`, {
      status: response.status,
      cause: await readTextSafely(response),
    });
  }
  try {
    const bytes = await readBytesWithCap(response, 16 * 1024 * 1024);
    if (!bytes) throw new Error('Empty or oversized response');
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch (error) {
    throw new ProviderHttpFailure('Provider returned a malformed response body', { cause: error });
  }
}
async function readTextSafely(response: Response): Promise<string> {
  try {
    const bytes = await readBytesWithCap(response, 64 * 1024);
    return bytes ? new TextDecoder().decode(bytes) : '';
  } catch {
    return '';
  }
}
export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}
export function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}
