import type { TextModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { TextModels } from '@/server/contexts/generation/infrastructure/providers/text';
export function thinkingModelFor(attempt: number, totalAttempts: number, textModels: TextModels): TextModel {
  return attempt >= totalAttempts - 1 ? textModels.gemini : textModels.deepseek;
}
