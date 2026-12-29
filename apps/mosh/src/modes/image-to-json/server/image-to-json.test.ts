import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import { toRunView } from '@/server/contexts/generation/application/get-run';
import { definition as imageToJson, type ImageToJsonInput } from '../definition';
import { imagePromptDocumentSchema } from '../document';
import { GenerationRun } from '@/server/contexts/generation/domain/run/generation-run';
import { pendingSlot, planSlot } from '@/server/contexts/generation/domain/run/run-slot';
import type {
  TextGenerationRequest,
  TextModel,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import { withSingleGemini } from '@/server/contexts/generation/infrastructure/providers/text/testing';
import { createImageToJsonPlanner } from './planner';
import { createImageToJsonRenderer } from './renderer';
const DOCUMENT = {
  meta_data: { style: 'iPhone Pro Max Photography', aspect_ratio: '9:16' },
  prompt_components: {
    subject: "A woman in an oversized blazer, mirror selfie at arm's length",
    environment: 'A hotel lobby with marble counters and a backlit mirror',
    lighting: 'Warm vanity light, Smart HDR holding the mirror bulbs',
    camera_gear: 'iPhone 17 Pro Max, Main Camera 24mm f/1.78',
    processing: 'Apple ProRAW, Deep Fusion, Shot on iPhone',
    imperfections: 'Mirror smudges, digital noise in the shadows, authentic skin texture',
  },
  full_prompt_string: 'mirror selfie, oversized blazer, hotel lobby, 24mm, ProRAW, Deep Fusion',
  negative_prompt: 'professional camera, DSLR, bokeh balls, anamorphic, cinema lighting, studio lighting',
};
const references: RunReferences = {
  subject: null,
  assets: { referenceAssetId: ['https://signed.example/reference-photo'] },
  personas: {},
  anchorUrl: null,
};
function fakeTextModel(answers: readonly string[]): TextModel & {
  requests: TextGenerationRequest[];
} {
  const requests: TextGenerationRequest[] = [];
  let calls = 0;
  return {
    name: 'fake-gemini',
    requests,
    generate: async (request) => {
      requests.push(request);
      return answers[Math.min(calls++, answers.length - 1)]!;
    },
  };
}
function runState(input: ImageToJsonInput) {
  const run = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000b2' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'image_to_json',
      modeVersion: 1,
      surface: 'json',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input,
      renderModel: 'nano-banana-2',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 30,
        planningFeeCredits: 0,
        perOutputCredits: 30,
        chargeEntryId: '0190a000-0000-7000-8000-0000000000c8' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  return run.toState();
}
function plannerFor(model: TextModel) {
  return createImageToJsonPlanner(imageToJson, {
    textModels: withSingleGemini({ gemini: model, deepseek: model }),
  });
}
describe('image_to_json planner', () => {
  it('sends the reference photo to Gemini under the smartphone system prompt and lands the document on the plan', async () => {
    const gemini = fakeTextModel([JSON.stringify(DOCUMENT)]);
    const input: ImageToJsonInput = {
      referenceAssetId: '0190a000-0000-7000-8000-0000000000aa',
      style: 'smartphone',
      instructions: 'make it a night flash shot',
    };
    const plans = await plannerFor(gemini).plan({ run: runState(input), references });
    expect(plans).toHaveLength(1);
    expect(plans[0]!.plan!.document).toEqual(DOCUMENT);
    expect(plans[0]!.plan!.prompt).toBe(DOCUMENT.full_prompt_string);
    expect(plans[0]!.title).toBe(DOCUMENT.prompt_components.subject);
    const request = gemini.requests[0]!;
    expect(request.system).toContain('iPhone Pro Max Photography');
    expect(request.imageUrls).toEqual(['https://signed.example/reference-photo']);
    expect(request.format).toBe('json');
    expect(request.prompt).toContain('make it a night flash shot');
  });
  it('works with no instructions', async () => {
    const gemini = fakeTextModel([JSON.stringify(DOCUMENT)]);
    const plans = await plannerFor(gemini).plan({
      run: runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
      references,
    });
    expect(plans).toHaveLength(1);
    expect(gemini.requests[0]!.prompt).toContain('reference photo');
  });
  it('reads the photo as it is under the classic style, with no iPhone persona', async () => {
    const gemini = fakeTextModel([JSON.stringify(DOCUMENT)]);
    await plannerFor(gemini).plan({
      run: runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
      references,
    });
    const system = gemini.requests[0]!.system!;
    expect(system).toContain('Describe, do not reinterpret');
    expect(system).not.toContain('iPhone Pro Max Photography');
  });
  it('earns the strict retry on unparseable output, then fails planning', async () => {
    const gemini = fakeTextModel(['not json', 'still not json']);
    await expect(
      plannerFor(gemini).plan({
        run: runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
        references,
      }),
    ).rejects.toMatchObject({ code: 'generation.planning_unusable' });
    expect(gemini.requests).toHaveLength(2);
    expect(gemini.requests[1]!.prompt).toContain('STRICT JSON FORMAT RETRY');
  });
  it('retries valid JSON of the wrong shape, then succeeds on the retry', async () => {
    const gemini = fakeTextModel([JSON.stringify({ scenes: [] }), JSON.stringify(DOCUMENT)]);
    const plans = await plannerFor(gemini).plan({
      run: runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
      references,
    });
    expect(plans).toHaveLength(1);
    expect(gemini.requests).toHaveLength(2);
  });
});
describe('image_to_json renderer', () => {
  const renderer = createImageToJsonRenderer();
  const render = (slot: ReturnType<typeof planSlot>) =>
    renderer.render({
      run: runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
      slot,
      model: 'nano-banana-2',
      references,
      resume: null,
      onSubmitted: async () => {},
    });
  it('serializes the plan document into an application/json artifact', async () => {
    const slot = planSlot(pendingSlot(0), 't', { document: DOCUMENT, prompt: DOCUMENT.full_prompt_string });
    const result = await render(slot);
    expect(result.kind).toBe('delivered');
    if (result.kind !== 'delivered') return;
    expect(result.content.contentType).toBe('application/json');
    expect(imagePromptDocumentSchema.parse(JSON.parse(new TextDecoder().decode(result.content.bytes)))).toEqual(
      DOCUMENT,
    );
  });
  it('fails internal on a slot without a usable document', async () => {
    expect(await render(planSlot(pendingSlot(0), 't', null))).toEqual({ kind: 'failed', failureCode: 'internal' });
    expect(await render(planSlot(pendingSlot(0), 't', { document: { nope: true } }))).toEqual({
      kind: 'failed',
      failureCode: 'internal',
    });
  });
});
describe('run view', () => {
  it('exposes the delivered document on the slot for image_to_json runs only', () => {
    const document = imagePromptDocumentSchema.parse(DOCUMENT);
    const state = {
      ...runState({ referenceAssetId: '0190a000-0000-7000-8000-0000000000aa', style: 'classic' }),
      status: 'running' as const,
      slots: [
        {
          ...planSlot(pendingSlot(0), 't', { document }),
          status: 'delivered' as const,
          assetId: '33333333-3333-4333-8333-333333333333' as never,
        },
      ],
    };
    const view = toRunView(state, new Map());
    expect(view.slots[0]!.document).toEqual(document);
    const otherMode = { ...state, mode: 'posts' as const };
    expect(toRunView(otherMode, new Map()).slots[0]!.document).toBeNull();
  });
});
