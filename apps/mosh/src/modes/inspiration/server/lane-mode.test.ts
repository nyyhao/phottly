import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import { definition as inspiration } from '../definition';
import type {
  TextGenerationRequest,
  TextModel,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import { runInspirationPipeline } from './vision-pipeline';
describe('inspiration lane b', () => {
  it('is an admin-only input field, not something this lane mode gates itself', () => {
    expect(inspiration.input.adminOnlyFields).toEqual(['lane']);
    expect(
      inspiration.input.schema.parse({ inspirationAssetId: '0190a000-0000-7000-8000-000000000001' }).lane,
    ).toBe('a');
  });
});
function fakeTextModel(answers: readonly string[]): TextModel & {
  requests: TextGenerationRequest[];
} {
  const queue = [...answers];
  const requests: TextGenerationRequest[] = [];
  return {
    name: 'fake-gemini',
    requests,
    generate: async (request) => {
      requests.push(request);
      const answer = queue.shift();
      if (answer === undefined) throw new Error('no more fake answers queued');
      return answer;
    },
  };
}
const baseSpecJson = JSON.stringify({
  camera: 'a',
  framing: 'b',
  environment: 'c',
  lighting: 'd',
  color_and_grade: 'e',
  outfit: 'f',
  pose: 'g',
  props: 'h',
  realism_notes: 'i',
});
describe('runInspirationPipeline', () => {
  it('pads a short writer response with the base spec rather than failing the run', async () => {
    const gemini = fakeTextModel([baseSpecJson, JSON.stringify({ variants: [JSON.parse(baseSpecJson)] })]);
    const scenes = await runInspirationPipeline(gemini, 'https://ref.example/inspiration-photo', 4);
    expect(scenes.map((scene) => scene.prompt)).toEqual([baseSpecJson, baseSpecJson, baseSpecJson, baseSpecJson]);
    expect(scenes.map((scene) => scene.title)).toEqual([
      'Inspiration 1',
      'Inspiration 2',
      'Inspiration 3',
      'Inspiration 4',
    ]);
  });
  it('fails outright, uncounted against the stage retry, when the vision stage omits a required key', async () => {
    const incompleteSpec = JSON.stringify({
      camera: 'a',
      framing: 'b',
      environment: 'c',
      lighting: 'd',
      outfit: '',
      pose: 'g',
    });
    const gemini = fakeTextModel([incompleteSpec]);
    await expect(runInspirationPipeline(gemini, 'https://ref.example/inspiration-photo', 2)).rejects.toMatchObject(
      {
        code: 'generation.inspiration_spec_unusable',
      },
    );
    expect(gemini.requests).toHaveLength(1);
  });
  it('strips a stray "safety" key from the base spec but leaves a writer-invented one alone', async () => {
    const specWithSafety = JSON.stringify({ ...JSON.parse(baseSpecJson), safety: 'flagged' });
    const variantWithSafety = { ...JSON.parse(baseSpecJson), safety: 'flagged' };
    const gemini = fakeTextModel([specWithSafety, JSON.stringify({ variants: [variantWithSafety] })]);
    const scenes = await runInspirationPipeline(gemini, 'https://ref.example/inspiration-photo', 2);
    expect(scenes[0]!.prompt).not.toContain('safety');
    expect(scenes[1]!.prompt).toContain('"safety":"flagged"');
  });
  it('propagates an AppError', async () => {
    const gemini = fakeTextModel([JSON.stringify({ camera: '' })]);
    await expect(
      runInspirationPipeline(gemini, 'https://ref.example/inspiration-photo', 1),
    ).rejects.toBeInstanceOf(AppError);
  });
});
