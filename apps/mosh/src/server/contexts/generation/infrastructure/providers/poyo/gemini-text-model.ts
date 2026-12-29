import type { TextGenerationRequest, TextModel } from '../contracts';
import { providerTextErrors } from '../text/provider-text-errors';
import { fetchInlineImage, type RemoteImageFetchDeps } from '../text/remote-image';
export type PoyoGeminiConfig = {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly timeoutMs: number;
};
export type PoyoGeminiDeps = RemoteImageFetchDeps;
const DATA_URI_PATTERN = /^data:([^;,]+);base64,(.+)$/i;
const HTTP_URL_PATTERN = /^https?:\/\//i;
const BLOCKING_FINISH_REASONS = new Set([
  'SAFETY',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'IMAGE_SAFETY',
  'RECITATION',
]);
const DEFAULT_TOP_P = 0.95;
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
type InlineDataPart = {
  readonly inlineData: {
    readonly mimeType: string;
    readonly data: string;
  };
};
async function toInlineDataPart(source: string, deps: PoyoGeminiDeps): Promise<InlineDataPart | undefined> {
  const trimmed = source.trim();
  if (!trimmed) return undefined;
  const dataMatch = DATA_URI_PATTERN.exec(trimmed);
  if (dataMatch) {
    return { inlineData: { mimeType: dataMatch[1]!, data: dataMatch[2]! } };
  }
  if (!HTTP_URL_PATTERN.test(trimmed)) return undefined;
  const inline = await fetchInlineImage(trimmed, {}, deps);
  return inline ? { inlineData: { mimeType: inline.mimeType, data: inline.base64 } } : undefined;
}
function extractCandidateTexts(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const texts: string[] = [];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const content = (candidate as Record<string, unknown>).content;
    if (!content || typeof content !== 'object') continue;
    const parts = (content as Record<string, unknown>).parts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
        texts.push((part as Record<string, unknown>).text as string);
      }
    }
  }
  return texts;
}
function extractBlockReason(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const root = payload as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const finishReason = (candidate as Record<string, unknown>).finishReason;
    if (typeof finishReason === 'string' && BLOCKING_FINISH_REASONS.has(finishReason)) {
      return finishReason;
    }
  }
  const promptFeedback = data.promptFeedback;
  if (promptFeedback && typeof promptFeedback === 'object') {
    const blockReason = (promptFeedback as Record<string, unknown>).blockReason;
    if (typeof blockReason === 'string' && blockReason) return blockReason;
  }
  return undefined;
}
export function createPoyoGeminiTextModel(config: PoyoGeminiConfig, deps: PoyoGeminiDeps): TextModel {
  return {
    name: 'poyo-gemini',
    async generate(request: TextGenerationRequest): Promise<string> {
      const promptText = request.system?.trim() ? `${request.system.trim()}\n\n${request.prompt}` : request.prompt;
      const parts: Array<Record<string, unknown>> = [{ text: promptText }];
      for (const image of request.imageUrls ?? []) {
        const part = await toInlineDataPart(image, deps);
        if (part) parts.push(part);
      }
      const generationConfig: Record<string, unknown> = { topP: DEFAULT_TOP_P };
      if (typeof request.temperature === 'number' && Number.isFinite(request.temperature)) {
        generationConfig.temperature = clamp(request.temperature, 0, 2);
      }
      if (
        typeof request.maxOutputTokens === 'number' &&
        Number.isFinite(request.maxOutputTokens) &&
        request.maxOutputTokens >= 1
      ) {
        generationConfig.maxOutputTokens = Math.trunc(request.maxOutputTokens);
      }
      if (request.format === 'json') {
        generationConfig.responseMimeType = 'application/json';
      }
      const requestBody = {
        contents: [{ role: 'user', parts }],
        generationConfig,
      };
      const timeout = AbortSignal.timeout(config.timeoutMs);
      let response: Response;
      try {
        response = await deps.fetch(`${config.baseUrl}/v1beta/models/${config.model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify(requestBody),
          signal: request.signal ? AbortSignal.any([request.signal, timeout]) : timeout,
        });
      } catch (error) {
        const message = timeout.aborted
          ? 'PoYo Gemini did not answer in time.'
          : 'PoYo Gemini request failed to reach the provider.';
        throw providerTextErrors.unavailable('poyo', message, error);
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        if (response.status === 429) {
          throw providerTextErrors.rateLimited('poyo', 'PoYo Gemini rate-limited the request.', undefined, detail);
        }
        if (response.status >= 500) {
          throw providerTextErrors.unavailable('poyo', `PoYo Gemini request failed (${response.status}).`, detail);
        }
        throw providerTextErrors.textFailed('PoYo Gemini rejected the request.', detail);
      }
      let payload: unknown;
      try {
        payload = await response.json();
      } catch (error) {
        throw providerTextErrors.textFailed('PoYo Gemini returned a response that was not JSON.', error);
      }
      const blockReason = extractBlockReason(payload);
      if (blockReason) {
        throw providerTextErrors.contentRefused(
          `PoYo Gemini blocked the request (finishReason: ${blockReason}).`,
          {
            finishReason: blockReason,
          },
        );
      }
      const text = extractCandidateTexts(payload).join('');
      if (!text) {
        throw providerTextErrors.textFailed('PoYo Gemini returned no text.', payload);
      }
      return text;
    },
  };
}
