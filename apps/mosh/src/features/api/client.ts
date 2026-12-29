import { z, type ZodType } from 'zod';
import { errorResponse } from '@/contracts/common';
import type { Query } from './paths';
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown> | undefined;
  readonly requestId: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  constructor(args: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(args.message);
    this.name = 'ApiError';
    this.status = args.status;
    this.code = args.code;
    this.details = args.details;
    this.requestId = args.requestId;
    this.retryAfterSeconds = args.retryAfterSeconds;
  }
}
export class ApiContractError extends Error {
  readonly path: string;
  readonly issues: unknown;
  constructor(path: string, issues: unknown) {
    super(`Response from ${path} did not match its contract`);
    this.name = 'ApiContractError';
    this.path = path;
    this.issues = issues;
  }
}
export type ApiRequest<T> = {
  readonly method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  readonly path: string;
  readonly query?: Query;
  readonly body?: unknown;
  readonly formData?: FormData;
  readonly response?: ZodType<T>;
  readonly idempotencyKey?: string;
  readonly signal?: AbortSignal;
};
function urlWithQuery(path: string, query: Query | undefined): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}
async function toApiError(response: Response, path: string): Promise<ApiError> {
  const requestId = response.headers.get('x-request-id') ?? undefined;
  const retryAfterHeader = response.headers.get('Retry-After');
  let code = `http.${response.status}`;
  let message = `Request to ${path} failed with status ${response.status}.`;
  let details: Record<string, unknown> | undefined;
  try {
    const parsed = errorResponse.safeParse(await response.json());
    if (parsed.success) {
      code = parsed.data.error.code;
      message = parsed.data.error.message;
      details = parsed.data.error.details;
    }
  } catch {}
  const retryFromDetails = typeof details?.retryAfterSeconds === 'number' ? details.retryAfterSeconds : undefined;
  const retryAfterSeconds = retryAfterHeader === null ? retryFromDetails : Number(retryAfterHeader);
  return new ApiError({ status: response.status, code, message, details, requestId, retryAfterSeconds });
}
async function request<T>(options: ApiRequest<T>): Promise<T> {
  const headers = new Headers();
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.idempotencyKey !== undefined) headers.set('Idempotency-Key', options.idempotencyKey);
  const response = await fetch(urlWithQuery(options.path, options.query), {
    method: options.method,
    credentials: 'same-origin',
    headers,
    body: options.formData ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    signal: options.signal,
  });
  if (!response.ok) throw await toApiError(response, options.path);
  if (options.response === undefined || response.status === 204) return undefined as T;
  const parsed = options.response.safeParse(await response.json());
  if (!parsed.success) throw new ApiContractError(options.path, z.treeifyError(parsed.error));
  return parsed.data;
}
export const apiClient = { request };
