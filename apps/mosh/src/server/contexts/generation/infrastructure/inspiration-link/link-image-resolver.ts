import {
  defaultDnsLookup,
  fetchWithValidatedRedirects,
  readBytesWithCap,
  validatePublicRemoteUrl,
  type DnsLookup,
  type FetchLike,
} from '../net/ssrf-safe-fetch';
import type { LinkImageResolution, LinkImageResolver } from '../../application/ports';
import { extractPreviewImageUrl, readBodyWithCap } from './preview-image';
const FETCH_TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  Accept: 'text/html,application/xhtml+xml,image/*',
  'Accept-Language': 'en',
};
export type LinkImageResolverDeps = {
  readonly fetch: FetchLike;
  readonly lookup?: DnsLookup;
};
export function createLinkImageResolver(deps: LinkImageResolverDeps): LinkImageResolver {
  const lookup = deps.lookup ?? defaultDnsLookup;
  const fetchSafely = (url: string): Promise<Response> =>
    fetchWithValidatedRedirects(
      url,
      deps.fetch,
      lookup,
      { headers: FETCH_HEADERS, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) },
      MAX_REDIRECTS,
    );
  const toImage = async (response: Response, sourceUrl: string): Promise<LinkImageResolution | null> => {
    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
    if (!contentType || !contentType.startsWith('image/')) return null;
    const bytes = await readBytesWithCap(response, MAX_IMAGE_BYTES);
    if (!bytes || bytes.byteLength === 0) return null;
    return { bytes, contentType, sourceUrl };
  };
  return {
    async resolve(url) {
      let page: Response;
      try {
        page = await fetchSafely(url);
      } catch {
        return null;
      }
      if (!page.ok) {
        void page.body?.cancel().catch(() => {});
        return null;
      }
      const contentType = page.headers.get('content-type') ?? '';
      if (contentType.startsWith('image/')) {
        return toImage(page, page.url || url);
      }
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        void page.body?.cancel().catch(() => {});
        return null;
      }
      const pageUrl = page.url || url;
      const html = await readBodyWithCap(page, MAX_HTML_BYTES);
      const candidate = extractPreviewImageUrl(html, pageUrl);
      if (!candidate) return null;
      const validated = await validatePublicRemoteUrl(candidate, lookup);
      if (!validated) return null;
      let image: Response;
      try {
        image = await fetchSafely(validated.toString());
      } catch {
        return null;
      }
      if (!image.ok) {
        void image.body?.cancel().catch(() => {});
        return null;
      }
      return toImage(image, pageUrl);
    },
  };
}
