import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAppError } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest } from '../contracts';
import { createDeepSeekTextModel, type DeepSeekConfig, type DeepSeekDeps } from './text-model';
type FetchImpl = DeepSeekDeps['fetch'];
const CONFIG: DeepSeekConfig = {
  apiKey: 'ds-key',
  baseUrl: 'https://api.deepseek.test',
  model: 'deepseek-chat',
  timeoutMs: 50,
  maxRetries: 2,
};
function baseRequest(overrides: Partial<TextGenerationRequest> = {}): TextGenerationRequest {
  return { prompt: 'plan a scene', format: 'text', ...overrides };
}
function chatCompletion(content: string): Response {
  return Response.json({ choices: [{ message: { content } }] });
}
type ChatCompletionRequestBody = {
  model: string;
  messages: Array<{
    role: string;
    content: string;
  }>;
  max_tokens: number;
  temperature: number;
  stream: boolean;
  response_format?: {
    type: string;
  };
};
function requestBodyOf(fetchImpl: ReturnType<typeof vi.fn<FetchImpl>>, callIndex = 0): ChatCompletionRequestBody {
  return JSON.parse(fetchImpl.mock.calls[callIndex]![1]!.body as string) as ChatCompletionRequestBody;
}
describe('createDeepSeekTextModel', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('sends a system+user message, default temperature and max_tokens', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('a scene'));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    const text = await model.generate(baseRequest({ system: 'be concise' }));
    expect(text).toBe('a scene');
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://api.deepseek.test/chat/completions');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer ds-key' });
    const body = requestBodyOf(fetchImpl);
    expect(body.model).toBe('deepseek-chat');
    expect(body.messages).toEqual([
      { role: 'system', content: 'be concise' },
      { role: 'user', content: 'plan a scene' },
    ]);
    expect(body.max_tokens).toBe(8192);
    expect(body.temperature).toBe(0.9);
    expect(body.stream).toBe(false);
    expect(body.response_format).toBeUndefined();
  });
  it('omits the system message when none is given', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('ok'));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    await model.generate(baseRequest());
    expect(requestBodyOf(fetchImpl).messages).toEqual([{ role: 'user', content: 'plan a scene' }]);
  });
  it('passes through a caller temperature and maxOutputTokens', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('ok'));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    await model.generate(baseRequest({ temperature: 0.2, maxOutputTokens: 256 }));
    const body = requestBodyOf(fetchImpl);
    expect(body.temperature).toBe(0.2);
    expect(body.max_tokens).toBe(256);
  });
  it('asks for a JSON object when format is json', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('{}'));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    await model.generate(baseRequest({ format: 'json' }));
    expect(requestBodyOf(fetchImpl).response_format).toEqual({ type: 'json_object' });
  });
  it('throws provider.images_unsupported when images are given', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('unused'));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    const error = await model
      .generate(baseRequest({ imageUrls: ['https://example.com/a.jpg'] }))
      .catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.images_unsupported').toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('throws a final error when DeepSeek is not configured', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => chatCompletion('unused'));
    const model = createDeepSeekTextModel({ ...CONFIG, apiKey: undefined }, { fetch: fetchImpl });
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'internal' && error.code === 'provider.text_failed').toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('throws provider.text_failed when the response has no content', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => Response.json({ choices: [] }));
    const model = createDeepSeekTextModel({ ...CONFIG, maxRetries: 0 }, { fetch: fetchImpl });
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.text_failed').toBe(true);
  });
  it('throws provider.text_failed on a malformed (non-JSON) response body', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('not json', { status: 200 }));
    const model = createDeepSeekTextModel({ ...CONFIG, maxRetries: 0 }, { fetch: fetchImpl });
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.text_failed').toBe(true);
  });
  it('maps a 4xx status other than 429 to a final provider.text_failed, without retrying', async () => {
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('bad request', { status: 400 }));
    const model = createDeepSeekTextModel(CONFIG, { fetch: fetchImpl });
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'internal' && error.code === 'provider.text_failed').toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('retries a 500, then a 429, then succeeds - bounded by maxRetries', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const fetchImpl = vi.fn<FetchImpl>(async () => {
      calls += 1;
      if (calls === 1) return new Response('boom', { status: 500 });
      if (calls === 2) return new Response('slow down', { status: 429 });
      return chatCompletion('recovered');
    });
    const model = createDeepSeekTextModel({ ...CONFIG, maxRetries: 2 }, { fetch: fetchImpl });
    const pending = model.generate(baseRequest());
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toBe('recovered');
    expect(calls).toBe(3);
  });
  it('throws once maxRetries is exhausted', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn<FetchImpl>(async () => new Response('boom', { status: 503 }));
    const model = createDeepSeekTextModel({ ...CONFIG, maxRetries: 2 }, { fetch: fetchImpl });
    const pending = model.generate(baseRequest()).catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    const error = await pending;
    expect(isAppError(error) && error.kind === 'unavailable').toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
  it('times out a hanging request and retries', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const fetchImpl = vi.fn<FetchImpl>(
      (_url, init) =>
        new Promise<Response>((resolve, reject) => {
          calls += 1;
          if (calls === 1) {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
            return;
          }
          resolve(chatCompletion('recovered after timeout'));
        }),
    );
    const model = createDeepSeekTextModel({ ...CONFIG, timeoutMs: 50, maxRetries: 1 }, { fetch: fetchImpl });
    const pending = model.generate(baseRequest());
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toBe('recovered after timeout');
    expect(calls).toBe(2);
  });
});
