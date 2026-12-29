import type { TextModels } from './index';
export function withSingleGemini(models: Omit<TextModels, 'geminiModels'>): TextModels {
  return { ...models, geminiModels: async () => [models.gemini] };
}
