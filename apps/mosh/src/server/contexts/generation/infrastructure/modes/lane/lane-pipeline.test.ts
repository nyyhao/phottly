import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '../../../application/ports';
import type { ImageModelKey } from '../../../domain/models/model-keys';
import { definition as customScene, type CustomSceneInput } from '@/modes/custom-scene/definition';
import { GenerationRun, type GenerationRunState } from '../../../domain/run/generation-run';
import type { ImageModel, ImageRenderRequest, TextGenerationRequest, TextModel } from '../../providers/contracts';
import { defineLaneMode, type LaneMode } from './lane-mode';
import { createLanePlanner } from './lane-planner';
import { createLaneRenderer } from './lane-renderer';
import { withSingleGemini } from '../../providers/text/testing';
const references: RunReferences = {
  subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: ['https://ref.example/front'] },
  assets: {},
  personas: {},
  anchorUrl: null,
};
function runState(outputs: number): GenerationRunState {
  const run = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'custom_scene',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input: { prompt: 'on a rooftop' },
      renderModel: 'nano-banana-2',
      requestedOutputs: outputs,
      pricing: {
        chargedCredits: 75 * outputs,
        planningFeeCredits: 0,
        perOutputCredits: 75,
        chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  return run.toState();
}
const modelMode = defineLaneMode<CustomSceneInput>({
  key: 'custom_scene',
  planningRequest: ({ input, outputs }) => ({
    system: 'system rules',
    prompt: `Plan ${outputs} scenes for: ${input.prompt}`,
    imageUrls: ['https://ref.example/avatar'],
    temperature: 0.35,
    maxOutputTokens: 16384,
  }),
  normalizeScenes: (raw) =>
    (Array.isArray(raw) ? raw : []).flatMap((entry) =>
      entry && typeof entry.prompt === 'string' && entry.prompt
        ? [{ title: String(entry.title ?? ''), prompt: entry.prompt }]
        : [],
    ),
  renderPrompt: ({ scene, references: refs }) => `${scene.prompt} | identity: ${refs.subject?.anchorUrl}`,
  renderReferences: ({ references: refs }) => [refs.subject!.anchorUrl, ...refs.subject!.angleUrls],
});
function textModel(answers: string[]): TextModel & {
  requests: TextGenerationRequest[];
} {
  const requests: TextGenerationRequest[] = [];
  return {
    name: 'fake-gemini',
    requests,
    generate: async (request) => {
      requests.push(request);
      const answer = answers.shift();
      if (answer === undefined) throw new Error('no more answers');
      return answer;
    },
  };
}
function plannerWith(mode: LaneMode<CustomSceneInput>, gemini: TextModel) {
  return createLanePlanner(customScene, mode, { textModels: withSingleGemini({ gemini, deepseek: gemini }) });
}
describe('lane planner', () => {
  it('plans with one model request and returns one plan per scene, capped at the slot count', async () => {
    const gemini = textModel([
      '{"scenes":[{"title":"A","prompt":"a"},{"title":"B","prompt":"b"},{"title":"C","prompt":"c"}]}',
    ]);
    const plans = await plannerWith(modelMode, gemini).plan({ run: runState(2), references });
    expect(plans).toEqual([
      { title: 'A', plan: { prompt: 'a' } },
      { title: 'B', plan: { prompt: 'b' } },
    ]);
    expect(gemini.requests[0]).toMatchObject({
      system: 'system rules',
      prompt: 'Plan 2 scenes for: on a rooftop',
      temperature: 0.35,
      format: 'json',
    });
  });
  it('salvages title/prompt pairs from broken JSON', async () => {
    const gemini = textModel(['{"scenes":[{"title":"A","prompt":"a"} {"title":"B","prompt":"b"}]']);
    const plans = await plannerWith(modelMode, gemini).plan({ run: runState(2), references });
    expect(plans.map((plan) => plan.title)).toEqual(['A', 'B']);
  });
  it('retries once with a stricter prompt at a lower temperature when nothing is usable', async () => {
    const gemini = textModel(['no json here', '{"scenes":[{"title":"A","prompt":"a"}]}']);
    const plans = await plannerWith(modelMode, gemini).plan({ run: runState(1), references });
    expect(plans).toHaveLength(1);
    expect(gemini.requests[1]!.prompt).toContain('STRICT JSON FORMAT RETRY:');
    expect(gemini.requests[1]!.temperature).toBe(0.2);
  });
  it('refuses for good when both attempts are unusable', async () => {
    const gemini = textModel(['nothing', 'still nothing']);
    await expect(plannerWith(modelMode, gemini).plan({ run: runState(1), references })).rejects.toMatchObject({
      kind: 'invalid',
      code: 'generation.planning_unusable',
    });
  });
  it('uses static scenes without calling a model', async () => {
    const gemini = textModel([]);
    const staticMode = { ...modelMode, staticScenes: () => [{ title: 'Fixed', prompt: 'fixed prompt' }] };
    const plans = await plannerWith(staticMode, gemini).plan({ run: runState(1), references });
    expect(plans).toEqual([{ title: 'Fixed', plan: { prompt: 'fixed prompt' } }]);
    expect(gemini.requests).toHaveLength(0);
  });
  it('moves to the next Gemini provider when one gives two unusable answers, or fails on its own', async () => {
    const poyo = textModel(['nothing', 'still nothing']);
    const replicate = textModel(['{"scenes":[{"title":"A","prompt":"a"}]}']);
    const planner = createLanePlanner(customScene, modelMode, {
      textModels: { gemini: poyo, geminiModels: async () => [poyo, replicate], deepseek: poyo },
    });
    await expect(planner.plan({ run: runState(1), references })).resolves.toHaveLength(1);
    expect(replicate.requests[0]!.temperature).toBe(0.35);
    const down: TextModel = {
      name: 'down',
      generate: async () => {
        throw new AppError('unavailable', 'provider.down', 'later');
      },
    };
    const backup = textModel(['{"scenes":[{"title":"B","prompt":"b"}]}']);
    const fallbackPlanner = createLanePlanner(customScene, modelMode, {
      textModels: { gemini: down, geminiModels: async () => [down, backup], deepseek: down },
    });
    await expect(fallbackPlanner.plan({ run: runState(1), references })).resolves.toEqual([
      { title: 'B', plan: { prompt: 'b' } },
    ]);
  });
  it('lets the queue retry when every Gemini provider is down', async () => {
    const down: TextModel = {
      name: 'down',
      generate: async () => {
        throw new AppError('unavailable', 'provider.down', 'later');
      },
    };
    const planner = createLanePlanner(customScene, modelMode, {
      textModels: { gemini: down, geminiModels: async () => [down, down], deepseek: down },
    });
    await expect(planner.plan({ run: runState(1), references })).rejects.toMatchObject({ kind: 'unavailable' });
  });
  it('lets the model refusal reach the use case', async () => {
    const gemini: TextModel = {
      name: 'refusing',
      generate: async () => {
        throw new AppError('invalid', 'provider.content_refused', 'no');
      },
    };
    await expect(plannerWith(modelMode, gemini).plan({ run: runState(1), references })).rejects.toMatchObject({
      code: 'provider.content_refused',
    });
  });
});
describe('lane renderer', () => {
  function imageModels(result: Awaited<ReturnType<ImageModel['render']>>) {
    const requests: ImageRenderRequest[] = [];
    const model: ImageModel = {
      key: 'nano-banana-2',
      render: async (request) => {
        requests.push(request);
        return result;
      },
    };
    return { requests, models: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel> };
  }
  const task = { provider: 'poyo' as const, taskId: 't-1', isFallback: false };
  function render(
    models: Record<ImageModelKey, ImageModel>,
    download = async () => ({ bytes: new Uint8Array([1]), contentType: 'image/jpeg' }),
  ) {
    const run = runState(1);
    const slot = { ...run.slots[0]!, title: 'Rooftop', plan: { prompt: 'standing on a rooftop' } };
    return createLaneRenderer(customScene, modelMode, {
      imageModels: models,
      download,
      isFinalDownloadFailure: (error) => error instanceof Error && error.message === 'final',
    }).render({ run, slot, model: 'nano-banana-2', references, resume: null, onSubmitted: async () => {} });
  }
  it('renders the mode prompt and references at 9:16 and the priced resolution, and downloads the output', async () => {
    const { requests, models } = imageModels({ kind: 'output', url: 'https://out.example/1.jpg', task });
    await expect(render(models)).resolves.toEqual({
      kind: 'delivered',
      content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' },
    });
    expect(requests).toEqual([
      {
        prompt: 'standing on a rooftop | identity: https://ref.example/avatar',
        referenceUrls: ['https://ref.example/avatar', 'https://ref.example/front'],
        aspectRatio: '9:16',
        resolution: '1K',
      },
    ]);
  });
  it('maps provider refusals and final failures to slot outcomes', async () => {
    await expect(render(imageModels({ kind: 'refused', task }).models)).resolves.toEqual({ kind: 'refused' });
    await expect(render(imageModels({ kind: 'failed', detail: 'boom', task }).models)).resolves.toEqual({
      kind: 'failed',
      failureCode: 'provider_error',
    });
  });
  it('fails the slot on a final download failure and retries a transient one', async () => {
    const { models } = imageModels({ kind: 'output', url: 'https://out.example/1.jpg', task });
    await expect(
      render(models, async () => {
        throw new Error('final');
      }),
    ).resolves.toEqual({ kind: 'failed', failureCode: 'provider_error' });
    await expect(
      render(models, async () => {
        throw new AppError('unavailable', 'providers.download.network_error', 'later');
      }),
    ).rejects.toMatchObject({ kind: 'unavailable' });
  });
});
