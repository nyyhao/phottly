import Replicate, { type ApiError } from 'replicate';
import { AppError, isAppError } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest, TextModel } from '../contracts';
import { providerTextErrors } from '../text/provider-text-errors';
export type ReplicatePredictionStatus = 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
export type ReplicatePrediction = {
  readonly id: string;
  readonly status: ReplicatePredictionStatus;
  readonly output?: unknown;
  readonly error?: unknown;
};
export interface ReplicateTransport {
  createPrediction(
    model: string,
    input: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<ReplicatePrediction>;
  getPrediction(id: string, signal?: AbortSignal): Promise<ReplicatePrediction>;
}
function isApiError(error: unknown): error is ApiError {
  return (
    error instanceof Error &&
    error.name === 'ApiError' &&
    'response' in error &&
    (
      error as {
        response: unknown;
      }
    ).response instanceof Response
  );
}
export function classifyReplicateError(error: unknown): AppError {
  if (isApiError(error)) {
    const { response } = error;
    if (response.status === 429) {
      const retryAfterHeader = response.headers.get('retry-after');
      const retryAfterSeconds = retryAfterHeader === null ? NaN : Number(retryAfterHeader);
      return providerTextErrors.rateLimited(
        'replicate',
        'Replicate rate-limited the request.',
        Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : undefined,
        error,
      );
    }
    if (response.status >= 500) {
      return providerTextErrors.unavailable('replicate', `Replicate request failed (${response.status}).`, error);
    }
    return providerTextErrors.textFailed('Replicate rejected the request.', error);
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return providerTextErrors.unavailable('replicate', 'Replicate request timed out.', error);
  }
  if (error instanceof TypeError) {
    return providerTextErrors.unavailable('replicate', 'Replicate request failed to reach the provider.', error);
  }
  return providerTextErrors.textFailed('Replicate request failed.', error);
}
export type ReplicateSdkTransportConfig = {
  readonly apiToken: string;
};
export type ReplicateSdkTransportDeps = {
  readonly fetch: typeof fetch;
};
export function createReplicateSdkTransport(
  config: ReplicateSdkTransportConfig,
  deps: ReplicateSdkTransportDeps,
): ReplicateTransport {
  const client = new Replicate({ auth: config.apiToken, fetch: deps.fetch });
  const toPrediction = (prediction: {
    id: string;
    status: string;
    output?: unknown;
    error?: unknown;
  }): ReplicatePrediction => ({
    id: prediction.id,
    status: prediction.status as ReplicatePredictionStatus,
    output: prediction.output,
    error: prediction.error,
  });
  return {
    async createPrediction(model, input, signal) {
      try {
        return toPrediction(await client.predictions.create({ model, input, signal }));
      } catch (error) {
        throw classifyReplicateError(error);
      }
    },
    async getPrediction(id, signal) {
      try {
        return toPrediction(await client.predictions.get(id, { signal }));
      } catch (error) {
        throw classifyReplicateError(error);
      }
    },
  };
}
export type ReplicateGeminiConfig = {
  readonly model: string;
  readonly pollIntervalMs?: number;
  readonly pollTimeoutMs?: number;
  readonly maxRetries?: number;
  readonly maxRateLimitRetries?: number;
  readonly defaultRateLimitDelayMs?: number;
};
export type ReplicateGeminiDeps = {
  readonly transport: ReplicateTransport;
};
const DEFAULT_POLL_INTERVAL_MS = 2500;
const DEFAULT_POLL_TIMEOUT_MS = 35 * 60 * 1000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_MAX_RATE_LIMIT_RETRIES = 6;
const DEFAULT_RATE_LIMIT_DELAY_MS = 12000;
const MIN_MAX_OUTPUT_TOKENS = 4096;
const DEFAULT_TOP_P = 0.95;
const JSON_MODE_INSTRUCTION = 'Return ONLY the JSON object - no markdown fences, no commentary.';
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function retryAfterMsOf(error: unknown): number | undefined {
  if (isAppError(error) && typeof error.details?.retryAfterMs === 'number') {
    return error.details.retryAfterMs;
  }
  return undefined;
}
function joinReplicateTextOutput(output: unknown): string {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) {
    return output.filter((part): part is string => typeof part === 'string').join('');
  }
  return '';
}
async function pollUntilDone(
  transport: ReplicateTransport,
  prediction: ReplicatePrediction,
  pollIntervalMs: number,
  pollTimeoutMs: number,
  signal?: AbortSignal,
): Promise<ReplicatePrediction> {
  let current = prediction;
  const startedAt = Date.now();
  while (current.status !== 'succeeded') {
    if (current.status === 'failed' || current.status === 'canceled') {
      throw providerTextErrors.textFailed('Replicate Gemini failed to produce output.', current.error);
    }
    if (Date.now() - startedAt > pollTimeoutMs) {
      throw providerTextErrors.unavailable('replicate', 'Replicate Gemini timed out waiting for a result.');
    }
    await sleep(pollIntervalMs);
    current = await transport.getPrediction(prediction.id, signal);
  }
  return current;
}
export function createReplicateGeminiTextModel(
  config: ReplicateGeminiConfig,
  deps: ReplicateGeminiDeps,
): TextModel {
  const pollIntervalMs = config.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const pollTimeoutMs = config.pollTimeoutMs ?? DEFAULT_POLL_TIMEOUT_MS;
  const maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
  const maxRateLimitRetries = config.maxRateLimitRetries ?? DEFAULT_MAX_RATE_LIMIT_RETRIES;
  const defaultRateLimitDelayMs = config.defaultRateLimitDelayMs ?? DEFAULT_RATE_LIMIT_DELAY_MS;
  return {
    name: 'replicate-gemini',
    async generate(request: TextGenerationRequest): Promise<string> {
      const systemInstruction =
        request.format === 'json' ? `${request.system ?? ''}\n\n${JSON_MODE_INSTRUCTION}`.trim() : request.system;
      const input: Record<string, unknown> = {
        prompt: request.prompt,
        top_p: DEFAULT_TOP_P,
        dynamic_thinking: true,
        max_output_tokens: Math.max(request.maxOutputTokens ?? MIN_MAX_OUTPUT_TOKENS, MIN_MAX_OUTPUT_TOKENS),
      };
      if (systemInstruction) input.system_instruction = systemInstruction;
      if (typeof request.temperature === 'number') input.temperature = request.temperature;
      if (request.imageUrls?.length) input.images = request.imageUrls;
      let attempt = 0;
      let rateLimitAttempt = 0;
      for (;;) {
        try {
          const submitted = await deps.transport.createPrediction(config.model, input, request.signal);
          const finished = await pollUntilDone(
            deps.transport,
            submitted,
            pollIntervalMs,
            pollTimeoutMs,
            request.signal,
          );
          const text = joinReplicateTextOutput(finished.output);
          if (!text) {
            throw providerTextErrors.textFailed('Replicate Gemini returned no text.', finished.output);
          }
          return text;
        } catch (error) {
          if (isAppError(error) && error.kind === 'rate_limited') {
            rateLimitAttempt += 1;
            if (rateLimitAttempt > maxRateLimitRetries) throw error;
            await sleep(retryAfterMsOf(error) ?? defaultRateLimitDelayMs);
            continue;
          }
          if (isAppError(error) && error.kind === 'unavailable') {
            attempt += 1;
            if (attempt >= maxRetries) throw error;
            await sleep(pollIntervalMs * attempt);
            continue;
          }
          throw error;
        }
      }
    },
  };
}
