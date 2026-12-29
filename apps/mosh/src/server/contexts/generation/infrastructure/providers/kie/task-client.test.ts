import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import type { FetchLike } from '../kit/http';
import { createKieTaskClient } from './task-client';
import { ProviderSubmitFailed } from '../kit/poll';
import { createTokenBucketRateLimiter } from '../kit/rate-limiter';
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}
function noopLimiter() {
  return createTokenBucketRateLimiter({ maxTokens: 1000, refillIntervalMs: 1 });
}
function client(fetchImpl: FetchLike) {
  return createKieTaskClient({
    apiKey: 'kie-key',
    baseUrl: 'https://api.kie.ai/api/v1/jobs',
    fetch: fetchImpl,
    submitTimeoutMs: 1000,
    statusTimeoutMs: 1000,
    submitLimiter: noopLimiter(),
    statusLimiter: noopLimiter(),
  });
}
describe('createKieTaskClient submit', () => {
  it('posts to /createTask with the model and input, authorized with the api key', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { taskId: 'kie-1' } }));
    const taskId = await client(fetchImpl).submit('nano-banana-2', { prompt: 'hello' });
    expect(taskId).toBe('kie-1');
    const [url, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.kie.ai/api/v1/jobs/createTask');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer kie-key' });
    expect(JSON.parse(init.body as string)).toEqual({ model: 'nano-banana-2', input: { prompt: 'hello' } });
  });
  it('parses a task id from a JSON-string-encoded data field', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: JSON.stringify({ task_id: 'kie-2' }) }));
    await expect(client(fetchImpl).submit('m', {})).resolves.toBe('kie-2');
  });
  it('falls back to a root-level taskId when data has none', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: {}, taskId: 'kie-3' }));
    await expect(client(fetchImpl).submit('m', {})).resolves.toBe('kie-3');
  });
  it('throws ProviderSubmitFailed, not AppError, when the envelope code is not 200', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { code: 400, msg: 'bad request' }));
    const error = await client(fetchImpl)
      .submit('m', {})
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderSubmitFailed);
    expect(error).not.toBeInstanceOf(AppError);
  });
  it('throws ProviderSubmitFailed when no task id is returned', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { code: 200, data: {} }));
    await expect(client(fetchImpl).submit('m', {})).rejects.toBeInstanceOf(ProviderSubmitFailed);
  });
  it('propagates a retryable AppError from the transport unchanged', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('quota', { status: 429 }));
    const error = await client(fetchImpl)
      .submit('m', {})
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('rate_limited');
  });
});
describe('createKieTaskClient status', () => {
  it('reports pending while state is neither success nor fail', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { data: { state: 'waiting' } }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({ kind: 'pending' });
  });
  it('reports succeeded from resultUrls', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { data: { state: 'success', resultUrls: ['https://out/1.mp4'] } }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'succeeded',
      urls: ['https://out/1.mp4'],
    });
  });
  it('reports succeeded from a JSON-string-encoded resultJson when resultUrls is absent', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: { state: 'success', resultJson: JSON.stringify({ resultUrls: ['https://out/2.mp4'] }) },
      }),
    );
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'succeeded',
      urls: ['https://out/2.mp4'],
    });
  });
  it('reports failed when success carries no result url', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { data: { state: 'success' } }));
    const status = await client(fetchImpl).status('t');
    expect(status.kind).toBe('failed');
  });
  it('reports failed with failMsg', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { data: { state: 'fail', failMsg: 'content error' } }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'failed',
      detail: 'content error',
      refusedByProvider: false,
    });
  });
  it('reports a final failed result (not a thrown error) for a non-2xx / malformed status response', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('nope', { status: 404 }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'failed',
      detail: 'Kie status check failed.',
      refusedByProvider: false,
    });
  });
  it('propagates a retryable AppError from the transport unchanged', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('down', { status: 502 }));
    await expect(client(fetchImpl).status('t')).rejects.toBeInstanceOf(AppError);
  });
});
