import { AppError, isAppError, isRetryable } from '@/server/kernel/domain/errors';
import type { ModePlanner } from '../../../application/ports';
import type { StartableModeDefinition } from '../../../domain/modes/mode-definition';
import type { ModeInput, PlannedSlot } from '../../../domain/run/generation-run';
import { parseFirstJsonDocument, salvageTitlePromptPairs } from '../../providers/text/json-document';
import type { LaneMode, LanePlannerDeps, LanePlanningContext, LaneScene } from './lane-mode';
export function createLanePlanner<Input extends ModeInput>(
  definition: StartableModeDefinition<Input>,
  mode: LaneMode<Input>,
  deps: LanePlannerDeps,
): ModePlanner {
  return {
    async plan({ run, references }) {
      const context: LanePlanningContext<Input> = {
        run,
        input: definition.input.schema.parse(run.input),
        references,
        outputs: run.slots.length,
        seed: run.id,
      };
      const scenes = await planScenes(mode, context, deps);
      return scenes.slice(0, context.outputs).map(toPlannedSlot);
    },
  };
}
async function planScenes<Input extends ModeInput>(
  mode: LaneMode<Input>,
  context: LanePlanningContext<Input>,
  deps: LanePlannerDeps,
): Promise<readonly LaneScene[]> {
  const staticScenes = mode.staticScenes?.(context);
  if (staticScenes && staticScenes.length > 0) return staticScenes;
  if (mode.customPlan) return mode.customPlan(context, deps);
  if (!mode.planningRequest || !mode.normalizeScenes) {
    throw new AppError(
      'internal',
      'generation.lane_mode_cannot_plan',
      `Mode ${mode.key} has no way to plan scenes.`,
    );
  }
  const request = mode.planningRequest(context);
  const attempts = [
    { prompt: request.prompt, temperature: request.temperature },
    {
      prompt: strictJsonRetryPrompt(request.prompt, context.outputs),
      temperature: Math.min(request.temperature, 0.2),
    },
  ];
  let unusable = false;
  let lastError: unknown;
  for (const model of await deps.textModels.geminiModels()) {
    try {
      for (const attempt of attempts) {
        const text = await model.generate({
          system: request.system,
          prompt: attempt.prompt,
          imageUrls: request.imageUrls,
          temperature: attempt.temperature,
          maxOutputTokens: request.maxOutputTokens,
          format: 'json',
        });
        const scenes = scenesFromModelText(text, mode, context);
        if (scenes.length > 0) return scenes;
      }
      unusable = true;
    } catch (error) {
      if (!worthAnotherProvider(error)) throw error;
      lastError = error;
    }
  }
  if (!unusable && lastError !== undefined) throw lastError;
  throw new AppError('invalid', 'generation.planning_unusable', 'The planner did not return usable scenes.', {
    cause: lastError,
  });
}
function worthAnotherProvider(error: unknown): boolean {
  return isAppError(error) && (isRetryable(error) || error.code === 'provider.text_failed');
}
function scenesFromModelText<Input extends ModeInput>(
  text: string,
  mode: LaneMode<Input>,
  context: LanePlanningContext<Input>,
): readonly LaneScene[] {
  const normalize = mode.normalizeScenes!;
  let document: unknown;
  try {
    document = parseFirstJsonDocument(text);
  } catch {
    return normalize(salvageTitlePromptPairs(text), context);
  }
  const raw =
    document !== null && typeof document === 'object'
      ? (
          document as {
            scenes?: unknown;
          }
        ).scenes
      : undefined;
  const scenes = normalize(raw, context);
  return scenes.length > 0 ? scenes : normalize(salvageTitlePromptPairs(text), context);
}
export function strictJsonRetryPrompt(basePrompt: string, sceneCount: number): string {
  return [
    basePrompt,
    'STRICT JSON FORMAT RETRY:',
    `Return exactly ${sceneCount} separate scene objects in the scenes array.`,
    'Every scene must be its own object: {"title":"...","prompt":"..."}, then the next object.',
    'Never put two title/prompt pairs inside one object. Never use duplicate keys inside a scene object.',
    'Return only one JSON object. No markdown fences, no commentary.',
  ].join('\n');
}
function toPlannedSlot(scene: LaneScene): PlannedSlot {
  return { title: scene.title, plan: { prompt: scene.prompt } };
}
