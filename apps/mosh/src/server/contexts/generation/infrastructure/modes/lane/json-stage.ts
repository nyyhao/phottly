import { AppError } from '@/server/kernel/domain/errors';
import type { TextModel } from '../../providers/contracts';
import { parseFirstJsonDocument } from '../../providers/text/json-document';
import { GEMINI_IMAGE_SYSTEM_PROMPT } from './prompt-blocks';
const STRICT_RETRY_SUFFIX =
  '\n\nSTRICT JSON FORMAT RETRY: your previous output was not parseable. Return exactly one JSON object, no markdown fences, no commentary, no trailing text.';
const STAGE_MAX_OUTPUT_TOKENS = 8192;
export async function runJsonStage<T>(
  model: TextModel,
  stage: {
    readonly prompt: string;
    readonly system?: string;
    readonly imageUrls?: readonly string[];
    readonly temperature: number;
    readonly retryTemperature?: number;
    readonly name: string;
    readonly parse: (json: unknown) => T;
  },
): Promise<T> {
  const attempts = [
    { prompt: stage.prompt, temperature: stage.temperature },
    { prompt: stage.prompt + STRICT_RETRY_SUFFIX, temperature: stage.retryTemperature ?? stage.temperature },
  ];
  let lastError: unknown;
  for (const attempt of attempts) {
    const text = await model.generate({
      system: stage.system ?? GEMINI_IMAGE_SYSTEM_PROMPT,
      prompt: attempt.prompt,
      imageUrls: stage.imageUrls,
      temperature: attempt.temperature,
      maxOutputTokens: STAGE_MAX_OUTPUT_TOKENS,
      format: 'json',
    });
    try {
      return stage.parse(parseFirstJsonDocument(text));
    } catch (error) {
      lastError = error;
    }
  }
  throw new AppError('invalid', 'generation.planning_unusable', 'The planner did not return a usable answer.', {
    details: { stage: stage.name },
    cause: lastError,
  });
}
