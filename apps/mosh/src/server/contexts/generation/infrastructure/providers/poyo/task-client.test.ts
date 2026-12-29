import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import type { FetchLike } from '../kit/http';
import { ProviderSubmitFailed } from '../kit/poll';
import { createPoyoTaskClient } from './task-client';
import { createTokenBucketRateLimiter } from '../kit/rate-limiter';
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}
function noopLimiter() {
  return createTokenBucketRateLimiter({ maxTokens: 1000, refillIntervalMs: 1 });
}
function client(fetchImpl: FetchLike) {
  return createPoyoTaskClient({
    apiKey: 'poyo-key',
    baseUrl: 'https://api.poyo.ai',
    fetch: fetchImpl,
    submitTimeoutMs: 1000,
    statusTimeoutMs: 1000,
    submitLimiter: noopLimiter(),
    statusLimiter: noopLimiter(),
  });
}
describe('createPoyoTaskClient submit', () => {
  it('posts to /api/generate/submit with the model and input, authorized with the api key', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { task_id: 'poyo-1' } }));
    const taskId = await client(fetchImpl).submit('nano-banana-2-new', { prompt: 'hello' });
    expect(taskId).toBe('poyo-1');
    const [url, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.poyo.ai/api/generate/submit');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer poyo-key' });
    expect(JSON.parse(init.body as string)).toEqual({ model: 'nano-banana-2-new', input: { prompt: 'hello' } });
  });
  it('reads a task id from data.taskId or a root-level task id too', async () => {
    const camel: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { taskId: 'poyo-2' } }));
    await expect(client(camel).submit('m', {})).resolves.toBe('poyo-2');
    const rootLevel: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { code: 200, task_id: 'poyo-3' }));
    await expect(client(rootLevel).submit('m', {})).resolves.toBe('poyo-3');
  });
  it('throws ProviderSubmitFailed, not AppError, when the envelope code is not 200', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { code: 400, msg: 'bad prompt' }));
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
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('busy', { status: 503 }));
    const error = await client(fetchImpl)
      .submit('m', {})
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
});
describe('createPoyoTaskClient status', () => {
  it('reports pending while status is neither finished nor failed', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { status: 'processing' } }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({ kind: 'pending' });
  });
  it('reports succeeded with the file urls when finished', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        code: 200,
        data: { status: 'finished', files: [{ file_url: 'https://out/1.png' }, { url: 'https://out/2.png' }] },
      }),
    );
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'succeeded',
      urls: ['https://out/1.png', 'https://out/2.png'],
    });
  });
  it('reports failed when finished without any file url', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { status: 'finished', files: [] } }));
    const status = await client(fetchImpl).status('t');
    expect(status.kind).toBe('failed');
    if (status.kind === 'failed') expect(status.refusedByProvider).toBe(false);
  });
  it('reports failed with the provider message when status is failed', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { code: 200, data: { status: 'failed', error_message: 'nope' } }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'failed',
      detail: 'nope',
      refusedByProvider: false,
    });
  });
  it('reports failed when the envelope code is not 200', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { code: 500, msg: 'try later' }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'failed',
      detail: 'try later',
      refusedByProvider: false,
    });
  });
  it('reports a final failed result (not a thrown error) for a non-2xx / malformed status response', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('nope', { status: 400 }));
    await expect(client(fetchImpl).status('t')).resolves.toEqual({
      kind: 'failed',
      detail: 'PoYo status check failed.',
      refusedByProvider: false,
    });
  });
  it('propagates a retryable AppError from the transport unchanged', async () => {
    const fetchImpl: FetchLike = vi.fn().mockRejectedValue(new TypeError('network down'));
    await expect(client(fetchImpl).status('t')).rejects.toBeInstanceOf(AppError);
  });
});
