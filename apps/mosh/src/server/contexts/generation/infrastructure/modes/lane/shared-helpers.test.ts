import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '../../../application/ports';
import type { TextModel } from '../../providers/contracts';
import { runJsonStage } from './json-stage';
import { compactPrompt, normalizeBasicScenes } from './prompt-blocks';
import {
  assetUrl,
  hasIdentityAngles,
  subjectAnchorUrl,
  withIdentityAngles,
  withPartnerReference,
} from './reference-order';
const references: RunReferences = {
  subject: { anchorUrl: 'avatar', angleUrls: ['front', 'left'] },
  assets: { productAssetId: ['product'] },
  personas: { partnerPersonaId: { anchorUrl: 'partner', angleUrls: ['partner-front'] } },
  anchorUrl: null,
};
describe('prompt blocks', () => {
  it('joins only non-blank parts', () => {
    expect(compactPrompt(['a', '', null, false, ' ', 'b'])).toBe('a\nb');
  });
  it('keeps scenes with a prompt, titles untitled ones by position and strips narrative backstory', () => {
    expect(
      normalizeBasicScenes([
        { title: ' Mirror ', prompt: 'Standing at a mirror. This photo exists because she was bored.' },
        { title: '', prompt: 'Sitting on a bed.' },
        { title: 'Empty', prompt: '   ' },
        'not a scene',
      ]),
    ).toEqual([
      { title: 'Mirror', prompt: 'Standing at a mirror.' },
      { title: 'Frame 2', prompt: 'Sitting on a bed.' },
    ]);
  });
});
describe('reference order', () => {
  it('appends identity angles and the partner after the caller’s references', () => {
    expect(withPartnerReference(references, withIdentityAngles(references, ['avatar', 'product']))).toEqual([
      'avatar',
      'product',
      'front',
      'left',
      'partner',
    ]);
    expect(hasIdentityAngles(references)).toBe(true);
    expect(assetUrl(references, 'productAssetId')).toBe('product');
    expect(assetUrl(references, 'baseImageAssetId')).toBeNull();
  });
  it('refuses a lane render without a subject', () => {
    expect(() => subjectAnchorUrl({ ...references, subject: null })).toThrow(AppError);
  });
});
describe('JSON stage', () => {
  function model(answers: string[]): TextModel & {
    prompts: string[];
  } {
    const prompts: string[] = [];
    return {
      name: 'fake',
      prompts,
      generate: async (request) => {
        prompts.push(request.prompt);
        return answers.shift() ?? '';
      },
    };
  }
  it('retries once with the strict suffix when the answer does not parse into the expected shape', async () => {
    const gemini = model(['{"wrong":true}', '{"scenes":["a"]}']);
    const result = await runJsonStage(gemini, {
      prompt: 'plan',
      temperature: 1,
      name: 'test.stage',
      parse: (json) => {
        const scenes = (
          json as {
            scenes?: unknown;
          }
        ).scenes;
        if (!Array.isArray(scenes)) throw new Error('no scenes');
        return scenes;
      },
    });
    expect(result).toEqual(['a']);
    expect(gemini.prompts[1]).toContain('STRICT JSON FORMAT RETRY');
  });
  it('refuses for good after two unusable answers', async () => {
    await expect(
      runJsonStage(model(['x', 'y']), {
        prompt: 'plan',
        temperature: 1,
        name: 'test.stage',
        parse: (json) => json,
      }),
    ).rejects.toMatchObject({ code: 'generation.planning_unusable', details: { stage: 'test.stage' } });
  });
});
