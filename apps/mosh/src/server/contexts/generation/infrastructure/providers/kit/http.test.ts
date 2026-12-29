import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import { asRecord, nonEmptyString, ProviderHttpFailure, requestJson, type FetchLike } from './http';
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
describe('requestJson', () => {
  it('returns the parsed JSON body on a 2xx response', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    const result = await requestJson(fetchImpl, {
      url: 'https://provider.example/submit',
      body: { a: 1 },
      timeoutMs: 1000,
    });
    expect(result).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://provider.example/submit',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ a: 1 }) }),
    );
  });
  it('sends no body for a GET request', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    await requestJson(fetchImpl, { url: 'https://provider.example/status/1', method: 'GET', timeoutMs: 1000 });
    const [, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeUndefined();
  });
  it('maps a network error to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 1000 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('maps a request that outlives its timeout to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    });
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 5 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('maps a 429 response to AppError rate_limited without leaking provider text into the message', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('account over quota', { status: 429 }));
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 1000 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('rate_limited');
    expect((error as AppError).message).not.toContain('account over quota');
    expect((error as AppError).cause).toBe('account over quota');
  });
  it('maps a 5xx response to AppError unavailable', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('boom', { status: 503 }));
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 1000 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).kind).toBe('unavailable');
  });
  it('maps another non-2xx response to a final ProviderHttpFailure, not an AppError', async () => {
    const fetchImpl: FetchLike = vi
      .fn()
      .mockResolvedValue(new Response('bad request: prompt required', { status: 400 }));
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 1000 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProviderHttpFailure);
    expect(error).not.toBeInstanceOf(AppError);
    expect((error as ProviderHttpFailure).detail).not.toContain('prompt required');
    expect((error as ProviderHttpFailure).cause).toBe('bad request: prompt required');
  });
  it('maps a malformed JSON body on a 2xx response to a final ProviderHttpFailure', async () => {
    const fetchImpl: FetchLike = vi.fn().mockResolvedValue(new Response('not json', { status: 200 }));
    const error = await requestJson(fetchImpl, { url: 'https://provider.example/submit', timeoutMs: 1000 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProviderHttpFailure);
  });
});
describe('asRecord', () => {
  it('narrows an object and treats everything else as empty', () => {
    expect(asRecord({ a: 1 })).toEqual({ a: 1 });
    expect(asRecord(null)).toEqual({});
    expect(asRecord('x')).toEqual({});
    expect(asRecord(undefined)).toEqual({});
  });
});
describe('nonEmptyString', () => {
  it('trims and rejects blank values', () => {
    expect(nonEmptyString('  hi  ')).toBe('hi');
    expect(nonEmptyString('   ')).toBeUndefined();
    expect(nonEmptyString(42)).toBeUndefined();
    expect(nonEmptyString(undefined)).toBeUndefined();
  });
});
