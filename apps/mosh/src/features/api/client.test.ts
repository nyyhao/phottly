import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiContractError, ApiError, apiClient } from './client';
import { paths } from './paths';
function stubFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(typeof input === 'string' ? input : input.toString(), init ?? {}),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
function lastCall(fetchMock: ReturnType<typeof stubFetch>): {
  url: string;
  init: RequestInit;
} {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error('fetch was not called');
  return { url: String(call[0]), init: call[1] ?? {} };
}
function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}
function errorEnvelope(init: {
  status: number;
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
  headers?: Record<string, string>;
}) {
  return jsonResponse(
    { error: { code: init.code ?? 'test.failed', message: init.message ?? 'Failed.', details: init.details } },
    { status: init.status, headers: init.headers },
  );
}
afterEach(() => {
  vi.unstubAllGlobals();
});
describe('apiClient.request', () => {
  it('parses a success body through the contract schema', async () => {
    const response = z.object({ answer: z.number() });
    stubFetch(() => jsonResponse({ answer: 42 }));
    await expect(apiClient.request({ method: 'GET', path: '/api/v1/x', response })).resolves.toEqual({
      answer: 42,
    });
  });
  it('sends GET with same-origin credentials and no body', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    await apiClient.request({ method: 'GET', path: paths.me(), response: z.object({}) });
    const { url, init } = lastCall(fetchMock);
    expect(url).toBe('/api/v1/me');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('same-origin');
    expect(init.body).toBeUndefined();
  });
  it('serializes the query, skipping null and undefined', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    await apiClient.request({
      method: 'GET',
      path: paths.runs(),
      query: { surface: 'studio', limit: 20, archived: false, cursor: null, skip: undefined },
      response: z.object({}),
    });
    expect(lastCall(fetchMock).url).toBe('/api/v1/runs?surface=studio&limit=20&archived=false');
  });
  it('sends a JSON body with the content type header', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    await apiClient.request({
      method: 'POST',
      path: paths.quotes(),
      body: { mode: 'posts' },
      response: z.object({}),
    });
    const { init } = lastCall(fetchMock);
    expect(init.body).toBe('{"mode":"posts"}');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });
  it('sends FormData untouched, letting the browser set the multipart boundary', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    const formData = new FormData();
    formData.set('file', new Blob(['x']), 'x.png');
    await apiClient.request({ method: 'POST', path: paths.assets(), formData, response: z.object({}) });
    const { init } = lastCall(fetchMock);
    expect(init.body).toBe(formData);
    expect(new Headers(init.headers).get('Content-Type')).toBeNull();
  });
  it('sends the Idempotency-Key header when one is given', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    await apiClient.request({
      method: 'POST',
      path: paths.runs(),
      body: {},
      idempotencyKey: 'idem-1',
      response: z.object({}),
    });
    expect(new Headers(lastCall(fetchMock).init.headers).get('Idempotency-Key')).toBe('idem-1');
  });
  it('returns undefined for a 204 with no schema', async () => {
    stubFetch(() => new Response(null, { status: 204 }));
    await expect(apiClient.request({ method: 'DELETE', path: '/api/v1/x' })).resolves.toBeUndefined();
  });
  it('maps the server error envelope to ApiError with request id', async () => {
    stubFetch(() =>
      errorEnvelope({
        status: 402,
        code: 'credits.insufficient',
        message: 'Not enough credits.',
        details: { balance: 10, requested: 75 },
        headers: { 'x-request-id': 'req-9' },
      }),
    );
    const error = await apiClient
      .request({ method: 'POST', path: paths.runs(), body: {} })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(402);
    expect(apiError.code).toBe('credits.insufficient');
    expect(apiError.message).toBe('Not enough credits.');
    expect(apiError.details).toEqual({ balance: 10, requested: 75 });
    expect(apiError.requestId).toBe('req-9');
  });
  it('reads retryAfterSeconds from the Retry-After header', async () => {
    stubFetch(() => errorEnvelope({ status: 429, code: 'kernel.rate_limited', headers: { 'Retry-After': '30' } }));
    const error = (await apiClient
      .request({ method: 'GET', path: '/api/v1/x' })
      .catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBe(30);
  });
  it('falls back to details.retryAfterSeconds when no header is set', async () => {
    stubFetch(() =>
      errorEnvelope({ status: 429, code: 'kernel.rate_limited', details: { retryAfterSeconds: 7 } }),
    );
    const error = (await apiClient
      .request({ method: 'GET', path: '/api/v1/x' })
      .catch((e: unknown) => e)) as ApiError;
    expect(error.retryAfterSeconds).toBe(7);
  });
  it('still throws an ApiError when the error body is not the envelope', async () => {
    stubFetch(() => new Response('<html>Bad Gateway</html>', { status: 502 }));
    const error = (await apiClient
      .request({ method: 'GET', path: '/api/v1/x' })
      .catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.code).toBe('http.502');
  });
  it('throws ApiContractError when the success body does not match the schema', async () => {
    stubFetch(() => jsonResponse({ answer: 'not a number' }));
    const error = await apiClient
      .request({ method: 'GET', path: '/api/v1/x', response: z.object({ answer: z.number() }) })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiContractError);
    expect((error as ApiContractError).path).toBe('/api/v1/x');
  });
});
