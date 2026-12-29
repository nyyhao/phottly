import { describe, expect, it } from 'vitest';
import { parseFirstJsonDocument } from '../text/json-document';
import { createFakeTextModels } from './fake-text-model';
const models = createFakeTextModels({ delayMs: 0 });
const model = models.gemini;
async function answer(
  system: string | undefined,
  prompt: string,
  format: 'json' | 'text' = 'json',
): Promise<string> {
  return model.generate({ system, prompt, format });
}
describe('createFakeTextModels', () => {
  it('fills every named slot — a planner sees the fake whichever provider name it asks for', async () => {
    expect(models.gemini.name).toBe('fake');
    expect(await models.geminiModels()).toHaveLength(2);
    expect(models.deepseek.name).toBe('fake');
  });
  it('answers a lane scene contract with exactly the requested number of scenes', async () => {
    const text = await answer(
      'You are a scene planner.',
      'Some intro.\nGenerate exactly 3 scenes.\nReturn the scenes array.',
    );
    const parsed = parseFirstJsonDocument(text) as {
      scenes: Array<{
        title: string;
        prompt: string;
      }>;
    };
    expect(parsed.scenes).toHaveLength(3);
    expect(parsed.scenes[0]).toMatchObject({ title: expect.any(String), prompt: expect.any(String) });
  });
  it('answers the UGC reaction planner with the session block and exactly N reactions', async () => {
    const text = await answer(
      'system',
      'Return STRICT JSON, one object, exactly this shape:\n{"setting_options":["...", ...5 items],"session":{...},"reactions":[{...}, ...exactly 4 items]}',
    );
    const parsed = parseFirstJsonDocument(text) as {
      session: Record<string, string>;
      reactions: unknown[];
    };
    expect(parsed.session.setting).toBeTruthy();
    expect(parsed.reactions).toHaveLength(4);
  });
  it('answers the inspiration stage-1 forensic spec with every required key', async () => {
    const text = await answer(
      undefined,
      'You are a forensic photo analyst. Reverse-engineer the attached photograph into a JSON recreation spec.',
    );
    const parsed = parseFirstJsonDocument(text) as Record<string, string>;
    for (const key of ['camera', 'environment', 'lighting', 'outfit', 'pose']) {
      expect(parsed[key]?.trim()).toBeTruthy();
    }
    for (const key of ['framing', 'color_and_grade', 'props', 'realism_notes']) {
      expect(parsed).toHaveProperty(key);
    }
  });
  it('answers the inspiration stage-2 writer with exactly the requested variants', async () => {
    const text = await answer(
      undefined,
      'You are a scene writer producing near-identical variants of one photograph spec.\n{"camera":"..."}\nReturn STRICT JSON: {"variants":[...]} with exactly 2 variant objects.',
    );
    const parsed = parseFirstJsonDocument(text) as {
      variants: unknown[];
    };
    expect(parsed.variants).toHaveLength(2);
  });
  it('matches slideshow length and uses the submitted topic', async () => {
    const data = JSON.parse(
      await answer(
        'Plan a vertical slideshow of 7 slides in the mixed format.',
        JSON.stringify({ topic: 'A city walk' }),
      ),
    );
    expect(data.slides).toHaveLength(7);
    expect(data.slides[0].text).toContain('6 views of A city walk');
  });
  it('falls back to a usable generic answer for a prompt with no known marker', async () => {
    const json = await answer('some new planner system', 'a reworded request', 'json');
    expect(() => parseFirstJsonDocument(json)).not.toThrow();
    const text = await answer('some new planner system', 'a reworded request', 'text');
    expect(text.length).toBeGreaterThan(0);
  });
});
