import { isRetryable } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest, TextModel } from '../contracts';
import { providerTextErrors } from '../text/provider-text-errors';
export type DeepSeekConfig = {
  readonly apiKey: string | undefined;
  readonly baseUrl: string;
  readonly model: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
};
export type DeepSeekDeps = {
  readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;
};
const DEFAULT_TEMPERATURE = 0.9;
const DEFAULT_MAX_TOKENS = 8192;
function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
type ChatCompletionBody = {
  model: string;
  messages: Array<{
    role: 'system' | 'user';
    content: string;
  }>;
  max_tokens: number;
  temperature: number;
  stream: false;
  response_format?: {
    type: 'json_object';
  };
};
async function callOnce(
  body: ChatCompletionBody,
  apiKey: string,
  config: DeepSeekConfig,
  deps: DeepSeekDeps,
  callerSignal: AbortSignal | undefined,
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const signal = callerSignal ? AbortSignal.any([controller.signal, callerSignal]) : controller.signal;
  try {
    let response: Response;
    try {
      response = await deps.fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw providerTextErrors.unavailable('deepseek', 'DeepSeek request timed out.', error);
      }
      throw providerTextErrors.unavailable('deepseek', 'DeepSeek request failed to reach the provider.', error);
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      if (response.status === 429) {
        throw providerTextErrors.rateLimited('deepseek', 'DeepSeek rate-limited the request.', undefined, detail);
      }
      if (isRetryableStatus(response.status)) {
        throw providerTextErrors.unavailable('deepseek', `DeepSeek request failed (${response.status}).`, detail);
      }
      throw providerTextErrors.textFailed('DeepSeek rejected the request.', detail);
    }
    let data: {
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };
    try {
      data = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
      };
    } catch (error) {
      throw providerTextErrors.textFailed('DeepSeek returned a response that was not JSON.', error);
    }
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw providerTextErrors.textFailed('DeepSeek returned no content.', data);
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}
export function createDeepSeekTextModel(config: DeepSeekConfig, deps: DeepSeekDeps): TextModel {
  return {
    name: 'deepseek',
    async generate(request: TextGenerationRequest): Promise<string> {
      if (request.imageUrls?.length) {
        throw providerTextErrors.imagesUnsupported('DeepSeek');
      }
      if (!config.apiKey) {
        throw providerTextErrors.textFailed('DeepSeek is not configured.');
      }
      const apiKey = config.apiKey;
      const messages: ChatCompletionBody['messages'] = request.system
        ? [
            { role: 'system', content: request.system },
            { role: 'user', content: request.prompt },
          ]
        : [{ role: 'user', content: request.prompt }];
      const body: ChatCompletionBody = {
        model: config.model,
        messages,
        max_tokens: request.maxOutputTokens ?? DEFAULT_MAX_TOKENS,
        temperature: request.temperature ?? DEFAULT_TEMPERATURE,
        stream: false,
      };
      if (request.format === 'json') {
        body.response_format = { type: 'json_object' };
      }
      let lastError: unknown;
      for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
        try {
          return await callOnce(body, apiKey, config, deps, request.signal);
        } catch (error) {
          lastError = error;
          if (!isRetryable(error) || attempt === config.maxRetries) {
            throw error;
          }
          await sleep(600 * 2 ** attempt + Math.floor(Math.random() * 250));
        }
      }
      throw lastError;
    },
  };
}
