import { readBytesWithCap } from '../bytes';
import { StudioError, upstream } from '../errors';

export type Json = Record<string, unknown>;
export type Transport = (url: string, options: RequestInit) => Promise<Response>;
export type Client = { key: string; fetch: Transport };

export function record(value: unknown): Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
}
export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
export function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function apiError(status: number): never {
  if (status === 401 || status === 403)
    throw new StudioError(
      409,
      'The provider rejected the API key or this model is not enabled for your account.',
    );
  if (status === 402) upstream('The provider reports insufficient credit. Check your account balance.');
  if (status === 429) throw new StudioError(429, 'The provider is busy or its rate limit was reached.');
  if (status === 400 || status === 422)
    upstream('The provider declined these inputs. Check the prompt and reference files.');
  if (status >= 500) throw new StudioError(503, 'The provider is temporarily unavailable.');
  upstream();
}

export async function requestJson(
  client: Client,
  url: string,
  options: {
    headers?: Record<string, string>;
    body?: Json | FormData;
    long?: boolean;
    method?: 'GET' | 'POST';
  } = {},
): Promise<Json> {
  const { body, headers, long = false } = options;
  const form = body instanceof FormData;
  try {
    const response = await client.fetch(url, {
      method: options.method ?? (body ? 'POST' : 'GET'),
      headers: { ...(body && !form ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: form ? body : body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(long ? 300_000 : 45_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      apiError(response.status);
    }
    const bytes = await readBytesWithCap(response, (long ? 48 : 2) * 1024 * 1024);
    return record(JSON.parse(bytes.toString()));
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      503,
      'Could not confirm the provider response. Check its dashboard before submitting again.',
    );
  }
}

export function bearer(client: Client) {
  return { Authorization: `Bearer ${client.key}` };
}
export function taskId(value: unknown) {
  const id = text(value);
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(id)) upstream('The provider did not return a valid task ID.');
  return id;
}
export function remoteUrl(value: unknown) {
  const url = text(value);
  if (!url || url.length > 8192 || !URL.canParse(url))
    upstream('The provider did not return a valid output URL.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) upstream();
  return url;
}
export function checkEnvelope(root: Json) {
  const code = Number(root.code ?? 200);
  if (root.success === false || (code !== 200 && code !== 0)) apiError(code);
  return record(root.data);
}

export type Task = { id: string; path?: string };
export type ProviderResult =
  | { kind: 'queued'; task: Task }
  | { kind: 'pending' }
  | { kind: 'url'; url: string }
  | { kind: 'bytes'; bytes: Buffer };
export const pending = { kind: 'pending' } as const;
export function queued(id: unknown, path?: string): ProviderResult {
  return { kind: 'queued', task: { id: taskId(id), path } };
}
export function completed(url: unknown): ProviderResult {
  return { kind: 'url', url: remoteUrl(url) };
}
export function inline(value: unknown): ProviderResult {
  if (typeof value !== 'string' || !value.length)
    upstream('No media was returned. Check the request in your provider dashboard.');
  return { kind: 'bytes', bytes: Buffer.from(value, 'base64') };
}
