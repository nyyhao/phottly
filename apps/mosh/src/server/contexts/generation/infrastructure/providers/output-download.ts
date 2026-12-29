import {
  fetchWithValidatedRedirects,
  defaultDnsLookup,
  readBytesWithCap,
  type DnsLookup,
} from '../net/ssrf-safe-fetch';
import { AppError } from '@/server/kernel/domain/errors';
import type { FetchLike } from './kit/http';
const DEFAULT_TIMEOUT_MS = 60000;
const DEFAULT_MAX_BYTES = 256 * 1024 * 1024;
const ALLOWED_CONTENT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'video/mp4',
]);
export type DownloadedOutput = {
  readonly bytes: Uint8Array;
  readonly contentType: string;
};
export class OutputDownloadFailed extends Error {
  readonly detail: string;
  constructor(
    detail: string,
    options: {
      cause?: unknown;
    } = {},
  ) {
    super('Provider output download failed');
    this.name = 'OutputDownloadFailed';
    this.detail = detail;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}
export type DownloadOptions = {
  readonly fetch: FetchLike;
  readonly lookup?: DnsLookup;
  readonly allowLocalPreview?: boolean;
  readonly timeoutMs?: number;
  readonly maxBytes?: number;
  readonly signal?: AbortSignal;
};
export async function downloadProviderOutput(url: string, options: DownloadOptions): Promise<DownloadedOutput> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', onExternalAbort);

  try {
    const init = { signal: controller.signal };
    const preview = options.allowLocalPreview && /^data:(image\/png|video\/mp4);base64,/.test(url);
    if (!preview && !url.startsWith('https://'))
      throw new OutputDownloadFailed('The provider must return an HTTPS output.');
    const response = preview
      ? await options.fetch(url, init)
      : await fetchWithValidatedRedirects(url, options.fetch, options.lookup ?? defaultDnsLookup, init);
    return await decodeOutput(response, url, maxBytes);
  } catch (error) {
    if (error instanceof OutputDownloadFailed || error instanceof AppError) throw error;
    throw new AppError(
      'unavailable',
      'providers.download.network_error',
      'The generated output could not be downloaded.',
      { cause: error },
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}
async function decodeOutput(response: Response, url: string, maxBytes: number): Promise<DownloadedOutput> {
  if (response.status === 429) {
    throw new AppError(
      'rate_limited',
      'providers.download.rate_limited',
      'The output host is rate limiting downloads.',
    );
  }
  if (response.status >= 500) {
    throw new AppError(
      'unavailable',
      'providers.download.server_error',
      'The output host is temporarily unavailable.',
    );
  }
  if (!response.ok) {
    throw new OutputDownloadFailed(`Output download returned ${response.status}`);
  }
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new OutputDownloadFailed(`Output declares a size over the ${maxBytes} byte limit.`);
  }

  const bytes = await readBytesWithCap(response, maxBytes);
  if (!bytes || !bytes.byteLength)
    throw new OutputDownloadFailed('The provider returned an empty or oversized output.');
  const contentType = normalizeContentType(response.headers.get('content-type'), url);
  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    throw new OutputDownloadFailed(`Unsupported output type: ${contentType}`);
  }
  return { bytes, contentType };
}
function normalizeContentType(contentType: string | null, url: string): string {
  const looksLikeMp4 = url.split('?')[0]?.toLowerCase().endsWith('.mp4') ?? false;
  if (!contentType) {
    return looksLikeMp4 ? 'video/mp4' : 'application/octet-stream';
  }
  const normalized = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalized === 'application/octet-stream' && looksLikeMp4) {
    return 'video/mp4';
  }
  if (normalized === 'image/jpg') {
    return 'image/jpeg';
  }
  return normalized;
}
