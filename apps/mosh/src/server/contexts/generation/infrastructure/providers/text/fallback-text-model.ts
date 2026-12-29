import { isAppError, isRetryable } from '@/server/kernel/domain/errors';
import type { TextGenerationRequest, TextModel } from '../contracts';
export function createFallbackTextModel(models: readonly TextModel[]): TextModel {
  if (models.length === 0) {
    throw new Error('createFallbackTextModel needs at least one model.');
  }
  return {
    name: models.map((model) => model.name).join(' -> '),
    async generate(request: TextGenerationRequest): Promise<string> {
      let lastError: unknown;
      for (const model of models) {
        try {
          return await model.generate(request);
        } catch (error) {
          lastError = error;
          if (!isWorthTryingElsewhere(error)) {
            throw error;
          }
        }
      }
      throw lastError;
    },
  };
}
function isWorthTryingElsewhere(error: unknown): boolean {
  return isRetryable(error) || (isAppError(error) && error.code === 'provider.text_failed');
}
