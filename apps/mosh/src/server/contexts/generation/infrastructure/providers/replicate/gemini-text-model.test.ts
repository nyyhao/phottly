import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError, isAppError } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest } from '../contracts';
import {
  classifyReplicateError,
  createReplicateGeminiTextModel,
  createReplicateSdkTransport,
  type ReplicatePrediction,
  type ReplicateTransport,
} from './gemini-text-model';
function baseRequest(overrides: Partial<TextGenerationRequest> = {}): TextGenerationRequest {
  return { prompt: 'describe the scene', format: 'text', ...overrides };
}
function succeeded(output: unknown, id = 'p1'): ReplicatePrediction {
  return { id, status: 'succeeded', output };
}
function fakeApiError(status: number, headers: Record<string, string> = {}): Error {
  const error = new Error(`Request failed with status ${status}`);
  error.name = 'ApiError';
  Object.assign(error, {
    request: new Request('https://api.replicate.com/v1/predictions'),
    response: new Response(null, { status, headers }),
  });
  return error;
}
describe('classifyReplicateError', () => {
  it('maps 429 to rate_limited, reading Retry-After in seconds', () => {
    const result = classifyReplicateError(fakeApiError(429, { 'retry-after': '3' }));
    expect(result.kind).toBe('rate_limited');
    expect(result.code).toBe('provider.replicate_rate_limited');
    expect(result.details?.retryAfterMs).toBe(3000);
  });
  it('maps 429 with no Retry-After header to rate_limited with no retryAfterMs', () => {
    const result = classifyReplicateError(fakeApiError(429));
    expect(result.kind).toBe('rate_limited');
    expect(result.details?.retryAfterMs).toBeUndefined();
  });
  it('maps a 5xx status to unavailable', () => {
    const result = classifyReplicateError(fakeApiError(503));
    expect(result.kind).toBe('unavailable');
  });
  it('maps a 4xx status other than 429 to a final provider.text_failed', () => {
    const result = classifyReplicateError(fakeApiError(400));
    expect(result.kind).toBe('internal');
    expect(result.code).toBe('provider.text_failed');
  });
  it('maps an AbortError to unavailable', () => {
    const result = classifyReplicateError(new DOMException('aborted', 'AbortError'));
    expect(result.kind).toBe('unavailable');
  });
  it('maps a network TypeError to unavailable', () => {
    const result = classifyReplicateError(new TypeError('fetch failed'));
    expect(result.kind).toBe('unavailable');
  });
  it('maps anything else to a final provider.text_failed', () => {
    const result = classifyReplicateError(new Error('mystery'));
    expect(result.code).toBe('provider.text_failed');
  });
});
describe('createReplicateSdkTransport', () => {
  it('submits a prediction and reads it back through the injected fetch', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (init?.method === 'POST') {
        return Response.json({ id: 'pred-1', status: 'starting' });
      }
      expect(url).toContain('pred-1');
      return Response.json({ id: 'pred-1', status: 'succeeded', output: 'done' });
    });
    const transport = createReplicateSdkTransport({ apiToken: 'token' }, { fetch: fetchImpl });
    const created = await transport.createPrediction('google/gemini-2.5-flash', { prompt: 'hi' });
    expect(created).toMatchObject({ id: 'pred-1', status: 'starting' });
    const polled = await transport.getPrediction('pred-1');
    expect(polled).toMatchObject({ id: 'pred-1', status: 'succeeded', output: 'done' });
  });
});
describe('createReplicateGeminiTextModel', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it("builds the request input with today's defaults", async () => {
    let capturedInput: Record<string, unknown> | undefined;
    const transport: ReplicateTransport = {
      createPrediction: async (_model, input) => {
        capturedInput = input;
        return succeeded('the answer');
      },
      getPrediction: async () => {
        throw new Error('should not poll when already succeeded');
      },
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    await model.generate(baseRequest({ system: 'be terse', temperature: 0.4 }));
    expect(capturedInput).toMatchObject({
      prompt: 'describe the scene',
      system_instruction: 'be terse',
      temperature: 0.4,
      top_p: 0.95,
      dynamic_thinking: true,
      max_output_tokens: 4096,
    });
  });
  it('floors max_output_tokens instead of using a caller value too small for thinking', async () => {
    let capturedInput: Record<string, unknown> | undefined;
    const transport: ReplicateTransport = {
      createPrediction: async (_model, input) => {
        capturedInput = input;
        return succeeded('ok');
      },
      getPrediction: async () => succeeded('ok'),
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    await model.generate(baseRequest({ maxOutputTokens: 100 }));
    expect(capturedInput?.max_output_tokens).toBe(4096);
  });
  it('respects a caller max_output_tokens above the floor', async () => {
    let capturedInput: Record<string, unknown> | undefined;
    const transport: ReplicateTransport = {
      createPrediction: async (_model, input) => {
        capturedInput = input;
        return succeeded('ok');
      },
      getPrediction: async () => succeeded('ok'),
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    await model.generate(baseRequest({ maxOutputTokens: 20000 }));
    expect(capturedInput?.max_output_tokens).toBe(20000);
  });
  it('appends a JSON-only instruction to the system message when format is json', async () => {
    let capturedInput: Record<string, unknown> | undefined;
    const transport: ReplicateTransport = {
      createPrediction: async (_model, input) => {
        capturedInput = input;
        return succeeded('{}');
      },
      getPrediction: async () => succeeded('{}'),
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    await model.generate(baseRequest({ system: 'be terse', format: 'json' }));
    expect(capturedInput?.system_instruction).toContain('be terse');
    expect(capturedInput?.system_instruction).toContain('Return ONLY the JSON object');
  });
  it('passes reference images through as URLs, only when present', async () => {
    let capturedInput: Record<string, unknown> | undefined;
    const transport: ReplicateTransport = {
      createPrediction: async (_model, input) => {
        capturedInput = input;
        return succeeded('ok');
      },
      getPrediction: async () => succeeded('ok'),
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    await model.generate(baseRequest());
    expect(capturedInput).not.toHaveProperty('images');
    await model.generate(baseRequest({ imageUrls: ['https://example.com/a.jpg'] }));
    expect(capturedInput?.images).toEqual(['https://example.com/a.jpg']);
  });
  it('returns the output immediately when the prediction is already succeeded', async () => {
    const transport: ReplicateTransport = {
      createPrediction: async () => succeeded('the answer'),
      getPrediction: async () => {
        throw new Error('should not poll');
      },
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1 },
      { transport },
    );
    await expect(model.generate(baseRequest())).resolves.toBe('the answer');
  });
  it('polls until the prediction succeeds, joining an array output', async () => {
    let getCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => ({ id: 'p1', status: 'starting' }),
      getPrediction: async () => {
        getCalls += 1;
        if (getCalls < 2) return { id: 'p1', status: 'processing' };
        return succeeded(['part one ', 'part two']);
      },
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1 },
      { transport },
    );
    await expect(model.generate(baseRequest())).resolves.toBe('part one part two');
    expect(getCalls).toBe(2);
  });
  it('throws provider.text_failed on a failed prediction, without retrying', async () => {
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        return { id: 'p1', status: 'failed', error: 'safety review' };
      },
      getPrediction: async () => {
        throw new Error('should not poll a terminal status');
      },
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1 },
      { transport },
    );
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.text_failed').toBe(true);
    expect(createCalls).toBe(1);
  });
  it('throws provider.text_failed when the output has no text', async () => {
    const transport: ReplicateTransport = {
      createPrediction: async () => succeeded(null),
      getPrediction: async () => succeeded(null),
    };
    const model = createReplicateGeminiTextModel({ model: 'google/gemini-2.5-flash' }, { transport });
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.text_failed').toBe(true);
  });
  it('retries a new prediction after an unavailable failure, up to maxRetries', async () => {
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        if (createCalls < 3) {
          throw providerUnavailable();
        }
        return succeeded('recovered');
      },
      getPrediction: async () => succeeded('recovered'),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1, maxRetries: 3 },
      { transport },
    );
    await expect(model.generate(baseRequest())).resolves.toBe('recovered');
    expect(createCalls).toBe(3);
  });
  it('throws once maxRetries is exhausted', async () => {
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        throw providerUnavailable();
      },
      getPrediction: async () => succeeded('unused'),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1, maxRetries: 2 },
      { transport },
    );
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'unavailable').toBe(true);
    expect(createCalls).toBe(2);
  });
  it('honors retryAfterMs from a rate_limited failure before retrying, bounded by maxRateLimitRetries', async () => {
    vi.useFakeTimers();
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        if (createCalls === 1) {
          throw providerRateLimited(5000);
        }
        return succeeded('recovered');
      },
      getPrediction: async () => succeeded('recovered'),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1, maxRateLimitRetries: 6 },
      { transport },
    );
    const pending = model.generate(baseRequest());
    await vi.advanceTimersByTimeAsync(5000);
    await expect(pending).resolves.toBe('recovered');
    expect(createCalls).toBe(2);
  });
  it('exhausts maxRateLimitRetries and throws the rate_limited error', async () => {
    vi.useFakeTimers();
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        throw providerRateLimited(1);
      },
      getPrediction: async () => succeeded('unused'),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1, maxRateLimitRetries: 2 },
      { transport },
    );
    const pending = model.generate(baseRequest()).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(10);
    const error = await pending;
    expect(isAppError(error) && error.kind === 'rate_limited').toBe(true);
    expect(createCalls).toBe(3);
  });
  it('times out polling and surfaces it as unavailable', async () => {
    const transport: ReplicateTransport = {
      createPrediction: async () => ({ id: 'p1', status: 'starting' }),
      getPrediction: async () => ({ id: 'p1', status: 'processing' }),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1, pollTimeoutMs: 5, maxRetries: 1 },
      { transport },
    );
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.kind === 'unavailable').toBe(true);
  });
  it('stops immediately on a non-retryable error (never retries after a refusal)', async () => {
    let createCalls = 0;
    const transport: ReplicateTransport = {
      createPrediction: async () => {
        createCalls += 1;
        throw providerRefused();
      },
      getPrediction: async () => succeeded('unused'),
    };
    const model = createReplicateGeminiTextModel(
      { model: 'google/gemini-2.5-flash', pollIntervalMs: 1 },
      { transport },
    );
    const error = await model.generate(baseRequest()).catch((e: unknown) => e);
    expect(isAppError(error) && error.code === 'provider.content_refused').toBe(true);
    expect(createCalls).toBe(1);
  });
});
function providerUnavailable() {
  return classifyReplicateError(new TypeError('fetch failed'));
}
function providerRateLimited(retryAfterMs: number) {
  return classifyReplicateError(fakeApiError(429, { 'retry-after': String(retryAfterMs / 1000) }));
}
function providerRefused() {
  return new AppError('invalid', 'provider.content_refused', 'refused');
}
