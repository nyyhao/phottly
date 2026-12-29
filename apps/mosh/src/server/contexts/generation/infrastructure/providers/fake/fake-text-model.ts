import type { TextGenerationRequest, TextModel } from '../contracts';
import type { TextModels } from '../text';
import {
  extractCount,
  genericFallback,
  genericLaneScenesJson,
  imageToJsonDocumentJson,
  inspirationVisionStageJson,
  inspirationWriterStageJson,
  slideshowDeckJson,
  ugcReactionPlanJson,
} from './canned-planner-answers';
import type { Sleep } from '../kit/rate-limiter';
const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export type FakeTextModelDeps = {
  readonly delayMs: number;
  readonly sleep?: Sleep;
};
function cannedAnswer(request: TextGenerationRequest): string {
  const system = request.system ?? '';
  const prompt = request.prompt;
  if (system.startsWith('Plan a vertical slideshow')) return slideshowDeckJson(system, prompt);
  if (system.includes('iPhone Pro Max Photography')) return imageToJsonDocumentJson();
  if (prompt.includes('"setting_options"') && prompt.includes('"reactions"')) {
    return ugcReactionPlanJson(extractCount(prompt, /exactly (\d+) items/, 4));
  }
  if (prompt.includes('forensic photo analyst')) return inspirationVisionStageJson();
  if (prompt.includes('near-identical variants of one photograph spec')) {
    return inspirationWriterStageJson(extractCount(prompt, /exactly (\d+) variant/, 1));
  }
  const sceneCount = extractCount(prompt, /Generate exactly (\d+) scenes/, 0);
  if (sceneCount > 0) return genericLaneScenesJson(sceneCount);
  return genericFallback(request.format);
}
export function createFakeTextModels(deps: FakeTextModelDeps): TextModels {
  const sleep = deps.sleep ?? defaultSleep;
  const model: TextModel = {
    name: 'fake',
    async generate(request) {
      if (deps.delayMs > 0) await sleep(deps.delayMs);
      return cannedAnswer(request);
    },
  };
  return { gemini: model, geminiModels: async () => [model, model], deepseek: model };
}
