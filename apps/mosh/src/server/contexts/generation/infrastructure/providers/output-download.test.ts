import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import type { FetchLike } from './kit/http';
import { downloadProviderOutput, OutputDownloadFailed } from './output-download';
function binaryResponse(body: Uint8Array, status: number, headers: Record<string, string> = {}): Response {
  return new Response(Buffer.from(body), { status, headers });
}
const lookup = async () => [{ address: '93.184.216.34', family: 4 as const }];
describe('downloadProviderOutput', () => {
  it('downloads the body and reports its normalized content type', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(binaryResponse(bytes, 200, { 'content-type': 'image/png' }));
    const result = await downloadProviderOutput('https://cdn/out.png', { lookup, fetch: fetchImpl });
    expect(Array.from(result.bytes)).toEqual([1, 2, 3]);
    expect(result.contentType).toBe('image/png');
  });
  it('normalizes image/jpg to image/jpeg', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(binaryResponse(new Uint8Array([1]), 200, { 'content-type': 'image/jpg' }));
    const result = await downloadProviderOutput('https://cdn/out.jpg', { lookup, fetch: fetchImpl });
    expect(result.contentType).toBe('image/jpeg');
  });
  it('treats an untyped .mp4 body as video/mp4', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(binaryResponse(new Uint8Array([1]), 200, { 'content-type': 'application/octet-stream' }));
    const result = await downloadProviderOutput('https://cdn/out.mp4?token=abc', { lookup, fetch: fetchImpl });
    expect(result.contentType).toBe('video/mp4');
  });
  it('rejects a declared content-length over the size cap without downloading the body', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(binaryResponse(new Uint8Array([1]), 200, { 'content-length': String(10) }));
    const error = await downloadProviderOutput('https://cdn/out.png', {
      lookup,
      fetch: fetchImpl,
      maxBytes: 5,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OutputDownloadFailed);
  });
  it('rejects a body that turns out to be oversized after download', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(binaryResponse(new Uint8Array(10), 200));
    const error = await downloadProviderOutput('https://cdn/out.png', {
      lookup,
      fetch: fetchImpl,
      maxBytes: 5,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OutputDownloadFailed);
  });
  it('rejects an unsupported content type', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(binaryResponse(new Uint8Array([1]), 200, { 'content-type': 'text/html' }));
    const error = await downloadProviderOutput('https://cdn/out', { lookup, fetch: fetchImpl }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(OutputDownloadFailed);
  });
  it('maps a 429 response to AppError rate_limited', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('slow down', { status: 429 }));
    const error = await downloadProviderOutput('https://cdn/out.png', { lookup, fetch: fetchImpl }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('rate_limited');
  });
  it('maps a 5xx response to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('boom', { status: 502 }));
    const error = await downloadProviderOutput('https://cdn/out.png', { lookup, fetch: fetchImpl }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('maps another non-2xx response to a final OutputDownloadFailed', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('missing', { status: 404 }));
    const error = await downloadProviderOutput('https://cdn/out.png', { lookup, fetch: fetchImpl }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(OutputDownloadFailed);
  });
  it('maps a network error to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockRejectedValue(new TypeError('network down'));
    const error = await downloadProviderOutput('https://cdn/out.png', { lookup, fetch: fetchImpl }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('maps a timeout to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    });
    const error = await downloadProviderOutput('https://cdn/out.png', {
      lookup,
      fetch: fetchImpl,
      timeoutMs: 5,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
});

it('keeps local preview bytes isolated from production downloads', async () => {
  const preview = 'data:image/png;base64,AQID';
  const get = vi.fn();
  await expect(downloadProviderOutput(preview, { fetch: get })).rejects.toBeInstanceOf(OutputDownloadFailed);
  expect(get).not.toHaveBeenCalled();
  expect((await downloadProviderOutput(preview, { fetch, allowLocalPreview: true })).bytes.length).toBe(3);
});
it('cancels downloads that exceed the cap while streaming', async () => {
  const cancel = vi.fn();
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(4));
    },
    cancel,
  });
  const get = vi.fn().mockResolvedValue(new Response(stream, { headers: { 'content-type': 'image/png' } }));
  await expect(
    downloadProviderOutput('https://cdn/out.png', { lookup, fetch: get, maxBytes: 6 }),
  ).rejects.toBeInstanceOf(OutputDownloadFailed);
  expect(cancel).toHaveBeenCalled();
});
