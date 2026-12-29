import {
  defaultDnsLookup,
  fetchWithValidatedRedirects,
  readBytesWithCap,
  type DnsLookup,
  type FetchLike,
} from '../../net/ssrf-safe-fetch';
export type { DnsLookup, FetchLike } from '../../net/ssrf-safe-fetch';
export type RemoteImageFetchDeps = {
  readonly fetch: FetchLike;
  readonly lookup?: DnsLookup;
};
export type RemoteImageFetchConfig = {
  readonly timeoutMs?: number;
  readonly maxBytes?: number;
};
const DEFAULT_TIMEOUT_MS = 20000;
const DEFAULT_MAX_BYTES = 15 * 1024 * 1024;
export type InlineImage = {
  readonly mimeType: string;
  readonly base64: string;
};
export async function fetchInlineImage(
  url: string,
  config: RemoteImageFetchConfig,
  deps: RemoteImageFetchDeps,
): Promise<InlineImage | null> {
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = config.maxBytes ?? DEFAULT_MAX_BYTES;
  const lookup = deps.lookup ?? defaultDnsLookup;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchWithValidatedRedirects(url, deps.fetch, lookup, { signal: controller.signal });
    if (!response.ok || !response.body) {
      return null;
    }
    const bytes = await readBytesWithCap(response, maxBytes);
    if (!bytes || bytes.byteLength === 0) {
      return null;
    }
    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
    const mimeType = contentType && contentType.startsWith('image/') ? contentType : 'image/jpeg';
    return { mimeType, base64: Buffer.from(bytes).toString('base64') };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
