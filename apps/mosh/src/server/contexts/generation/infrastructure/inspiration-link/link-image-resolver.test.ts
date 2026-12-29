import { describe, expect, it, vi } from 'vitest';
import type { DnsLookup, FetchLike } from '../net/ssrf-safe-fetch';
import { createLinkImageResolver } from './link-image-resolver';
function blobOf(bytes: Uint8Array): Blob {
  return new Blob([bytes as unknown as BlobPart]);
}
function imageResponse(bytes: Uint8Array, url: string, init: ResponseInit = {}): Response {
  const response = new Response(blobOf(bytes), {
    status: 200,
    headers: { 'content-type': 'image/jpeg', ...(init.headers as Record<string, string> | undefined) },
    ...init,
  });
  Object.defineProperty(response, 'url', { value: url });
  return response;
}
function htmlResponse(html: string, url: string): Response {
  const response = new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  Object.defineProperty(response, 'url', { value: url });
  return response;
}
const PUBLIC_LOOKUP: DnsLookup = async () => [{ address: '93.184.216.34', family: 4 }];
const PIN_HTML = '<html><head><meta property="og:image" content="https://cdn.example.com/pin.jpg"></head></html>';
describe('createLinkImageResolver', () => {
  it('returns a direct image link as the image, without a second fetch', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const fetchImpl = vi.fn<FetchLike>(async () => imageResponse(bytes, 'https://cdn.example.com/a.jpg'));
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    const result = await resolver.resolve('https://cdn.example.com/a.jpg');
    expect(result).toEqual({ bytes, contentType: 'image/jpeg', sourceUrl: 'https://cdn.example.com/a.jpg' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('extracts og:image from an HTML page and fetches that image', async () => {
    const bytes = new Uint8Array([9, 9]);
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(htmlResponse(PIN_HTML, 'https://www.pinterest.com/pin/123/'))
      .mockResolvedValueOnce(imageResponse(bytes, 'https://cdn.example.com/pin.jpg'));
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    const result = await resolver.resolve('https://pin.it/abc123');
    expect(result).toEqual({ bytes, contentType: 'image/jpeg', sourceUrl: 'https://www.pinterest.com/pin/123/' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1]![0]).toBe('https://cdn.example.com/pin.jpg');
  });
  it('refuses a literal private/loopback address without fetching', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => imageResponse(new Uint8Array([1]), 'http://127.0.0.1/a.jpg'));
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    const result = await resolver.resolve('http://127.0.0.1/a.jpg');
    expect(result).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('refuses an HTML page whose og:image resolves to a private host', async () => {
    const html =
      '<html><head><meta property="og:image" content="http://169.254.169.254/latest/meta-data"></head></html>';
    const fetchImpl = vi.fn<FetchLike>(async () => htmlResponse(html, 'https://example.com/'));
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    const result = await resolver.resolve('https://example.com/');
    expect(result).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('returns null when the page has no usable preview image', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () =>
      htmlResponse('<html><head></head></html>', 'https://example.com/'),
    );
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    await expect(resolver.resolve('https://example.com/')).resolves.toBeNull();
  });
  it('returns null for a content type that is neither an image nor html', async () => {
    const fetchImpl = vi.fn<FetchLike>(
      async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    await expect(resolver.resolve('https://example.com/data.json')).resolves.toBeNull();
  });
  it('returns null when the fetch itself fails', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => {
      throw new Error('network down');
    });
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    await expect(resolver.resolve('https://example.com/')).resolves.toBeNull();
  });
  it('returns null when the response is not ok', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => new Response(null, { status: 404 }));
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    await expect(resolver.resolve('https://example.com/missing.jpg')).resolves.toBeNull();
  });
  it('refuses an image larger than the configured cap', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () =>
      imageResponse(new Uint8Array(64), 'https://cdn.example.com/big.jpg', {
        headers: { 'content-length': '99999999' },
      }),
    );
    const resolver = createLinkImageResolver({ fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    await expect(resolver.resolve('https://cdn.example.com/big.jpg')).resolves.toBeNull();
  });
});
