import { describe, expect, it, vi } from 'vitest';
import { fetchInlineImage, type DnsLookup, type FetchLike } from './remote-image';
function blobOf(bytes: Uint8Array): Blob {
  return new Blob([bytes as unknown as BlobPart]);
}
function jpegResponse(bytes: Uint8Array, init: ResponseInit = {}): Response {
  return new Response(blobOf(bytes), {
    status: 200,
    headers: { 'content-type': 'image/jpeg', ...(init.headers as Record<string, string> | undefined) },
    ...init,
  });
}
const PUBLIC_LOOKUP: DnsLookup = async () => [{ address: '93.184.216.34', family: 4 }];
describe('fetchInlineImage', () => {
  it('fetches a public URL and returns base64 with its content type', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchImpl = vi.fn<FetchLike>(async () => jpegResponse(bytes));
    const result = await fetchInlineImage(
      'https://example.com/a.jpg',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toEqual({ mimeType: 'image/jpeg', base64: Buffer.from(bytes).toString('base64') });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('falls back to image/jpeg when content-type is missing or not an image', async () => {
    const fetchImpl = vi.fn<FetchLike>(
      async () =>
        new Response(blobOf(new Uint8Array([1])), { status: 200, headers: { 'content-type': 'text/plain' } }),
    );
    const result = await fetchInlineImage(
      'https://example.com/a',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result?.mimeType).toBe('image/jpeg');
  });
  it('refuses a non-http(s) scheme without fetching', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jpegResponse(new Uint8Array([1])));
    const result = await fetchInlineImage(
      'ftp://example.com/a.jpg',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it.each([
    'http://127.0.0.1/a.jpg',
    'http://10.0.0.5/a.jpg',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/a.jpg',
  ])('refuses a literal private/loopback address: %s', async (url) => {
    const fetchImpl = vi.fn<FetchLike>(async () => jpegResponse(new Uint8Array([1])));
    const result = await fetchInlineImage(url, {}, { fetch: fetchImpl, lookup: PUBLIC_LOOKUP });
    expect(result).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('refuses a hostname that resolves only to a private address', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jpegResponse(new Uint8Array([1])));
    const lookup: DnsLookup = async () => [{ address: '10.1.2.3', family: 4 }];
    const result = await fetchInlineImage('https://internal.example.net/a.jpg', {}, { fetch: fetchImpl, lookup });
    expect(result).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('follows a redirect to another public host', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://cdn.example.com/a.jpg' } }),
      )
      .mockResolvedValueOnce(jpegResponse(new Uint8Array([9, 9])));
    const result = await fetchInlineImage(
      'https://example.com/a.jpg',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).not.toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1]![0]).toBe('https://cdn.example.com/a.jpg');
  });
  it('refuses a redirect to a private host and does not follow it', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/steal' } }));
    const result = await fetchInlineImage(
      'https://example.com/a.jpg',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('refuses a body larger than the configured cap', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jpegResponse(new Uint8Array(64)));
    const result = await fetchInlineImage(
      'https://example.com/a.jpg',
      { maxBytes: 8 },
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toBeNull();
  });
  it('refuses a declared content-length over the cap without reading the body', async () => {
    let bodyReaderSpy: ReturnType<typeof vi.spyOn> | undefined;
    const fetchImpl = vi.fn<FetchLike>(async () => {
      const response = jpegResponse(new Uint8Array(64), { headers: { 'content-length': '999999' } });
      bodyReaderSpy = vi.spyOn(response.body!, 'getReader');
      return response;
    });
    const result = await fetchInlineImage(
      'https://example.com/a.jpg',
      { maxBytes: 8 },
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toBeNull();
    expect(bodyReaderSpy).not.toHaveBeenCalled();
  });
  it('times out a hanging fetch', async () => {
    vi.useFakeTimers();
    try {
      const fetchImpl = vi.fn<FetchLike>(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
          }),
      );
      const pending = fetchInlineImage(
        'https://example.com/a.jpg',
        { timeoutMs: 50 },
        { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
      );
      await vi.advanceTimersByTimeAsync(50);
      await expect(pending).resolves.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('returns null when the response is not ok', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => new Response(null, { status: 404 }));
    const result = await fetchInlineImage(
      'https://example.com/missing.jpg',
      {},
      { fetch: fetchImpl, lookup: PUBLIC_LOOKUP },
    );
    expect(result).toBeNull();
  });
});
