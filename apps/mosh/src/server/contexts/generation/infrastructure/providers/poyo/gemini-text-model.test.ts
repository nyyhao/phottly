import { describe, expect, it, vi } from 'vitest';
import { isAppError } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest } from '../contracts';
import { createPoyoGeminiTextModel, type PoyoGeminiDeps } from './gemini-text-model';
type FetchImpl = PoyoGeminiDeps['fetch'];
const CONFIG = { apiKey: 'poyo-key', baseUrl: 'https://api.poyo.test', model: 'gemini-test', timeoutMs: 60000 };
const ENDPOINT = `${CONFIG.baseUrl}/v1beta/models/${CONFIG.model}:generateContent`;
function textCandidateResponse(texts: string[]): Response {
  return Response.json({
    candidates: [{ content: { parts: texts.map((text) => ({ text })) }, finishReason: 'STOP' }],
  });
}
function baseRequest(overrides: Partial<TextGenerationRequest> = {}): TextGenerationRequest {
  return { prompt: 'describe the scene', format: 'text', ...overrides };
}
function depsWithFetch(fetchImpl: FetchImpl): PoyoGeminiDeps {
  return { fetch: fetchImpl, lookup: async () => [{ address: '93.184.216.34', family: 4 }] };
}
type ParsedRequestBody = {
  contents: Array<{
    role: string;
    parts: Array<Record<string, unknown>>;
  }>;
  generationConfig: Record<string, unknown>;
};
function requestBodyOf(fetchImpl: ReturnType<typeof vi.fn<FetchImpl>>, callIndex = 0): ParsedRequestBody {
  return JSON.parse(fetchImpl.mock.calls[callIndex]![1]!.body as string) as ParsedRequestBody;
}
describe('createPoyoGeminiTextModel', () => {
  it('sends system+prompt, temperature, maxOutputTokens and the default topP', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => textCandidateResponse(['hello']));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    await model.generate(baseRequest({ system: 'You are terse.', temperature: 1.4, maxOutputTokens: 512 }));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(ENDPOINT);
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer poyo-key' });
    const body = requestBodyOf(fetchImpl);
    expect(body.contents[0].parts[0].text).toBe('You are terse.\n\ndescribe the scene');
    expect(body.generationConfig).toMatchObject({ topP: 0.95, temperature: 1.4, maxOutputTokens: 512 });
  });
  it('sets responseMimeType to application/json when format is json', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => textCandidateResponse(['{}']));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    await model.generate(baseRequest({ format: 'json' }));
    expect(requestBodyOf(fetchImpl).generationConfig.responseMimeType).toBe('application/json');
  });
  it('clamps temperature into the 0-2 range', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => textCandidateResponse(['hi']));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    await model.generate(baseRequest({ temperature: 9 }));
    expect(requestBodyOf(fetchImpl).generationConfig.temperature).toBe(2);
  });
  it('inlines a data: URI image without any network fetch', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async (url) => {
      if (url === ENDPOINT) return textCandidateResponse(['ok']);
      throw new Error(`unexpected fetch: ${url}`);
    });
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    await model.generate(baseRequest({ imageUrls: ['data:image/png;base64,AAAA'] }));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(requestBodyOf(fetchImpl).contents[0].parts[1]).toEqual({
      inlineData: { mimeType: 'image/png', data: 'AAAA' },
    });
  });
  it('fetches an http(s) image URL through the SSRF-safe fetch and inlines it', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async (url) => {
      if (url === ENDPOINT) return textCandidateResponse(['ok']);
      if (url === 'https://example.com/ref.jpg') {
        return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    await model.generate(baseRequest({ imageUrls: ['https://example.com/ref.jpg'] }));
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(requestBodyOf(fetchImpl, 1).contents[0].parts[1]).toEqual({
      inlineData: { mimeType: 'image/jpeg', data: Buffer.from([1, 2, 3]).toString('base64') },
    });
  });
  it('skips a reference image that resolves to a private address, without failing the call', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async (url) => {
      if (url === ENDPOINT) return textCandidateResponse(['ok']);
      throw new Error(`unexpected fetch: ${url}`);
    });
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const text = await model.generate(baseRequest({ imageUrls: ['http://169.254.169.254/latest/meta-data'] }));
    expect(text).toBe('ok');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(requestBodyOf(fetchImpl).contents[0].parts).toHaveLength(1);
  });
  it('joins multiple candidate text parts', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => textCandidateResponse(['part one ', 'part two']));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const text = await model.generate(baseRequest());
    expect(text).toBe('part one part two');
  });
  it('throws content_refused when the response is blocked', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () =>
      Response.json({ candidates: [{ content: { parts: [] }, finishReason: 'SAFETY' }] }),
    );
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'invalid' && error.code === 'provider.content_refused').toBe(true);
  });
  it('throws content_refused on a prompt-level block with no candidates', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () =>
      Response.json({ candidates: [], promptFeedback: { blockReason: 'OTHER' } }),
    );
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.content_refused').toBe(true);
  });
  it('throws provider.text_failed when there are no candidates and no block reason', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => Response.json({ candidates: [] }));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'internal' && error.code === 'provider.text_failed').toBe(true);
  });
  it('throws provider.text_failed on a malformed (non-JSON) response body', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('not json', { status: 200 }));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.text_failed').toBe(true);
  });
  it('maps HTTP 429 to rate_limited', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('slow down', { status: 429 }));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'rate_limited').toBe(true);
  });
  it('maps a 5xx status to unavailable', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('boom', { status: 503 }));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'unavailable').toBe(true);
  });
  it('maps a 4xx status other than 429 to a final provider.text_failed', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('bad request', { status: 400 }));
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'internal' && error.code === 'provider.text_failed').toBe(true);
  });
  it('gives up on a request that does not answer in time, as unavailable', async () => {
    const fetchImpl = vi.fn<FetchImpl>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const model = createPoyoGeminiTextModel({ ...CONFIG, timeoutMs: 20 }, depsWithFetch(fetchImpl));
    await expect(model.generate(baseRequest())).rejects.toMatchObject({ kind: 'unavailable' });
  });
  it('maps a network failure to unavailable', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => {
      throw new TypeError('fetch failed');
    });
    const model = createPoyoGeminiTextModel(CONFIG, depsWithFetch(fetchImpl));
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'unavailable').toBe(true);
  });
});
