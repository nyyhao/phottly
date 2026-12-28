import { describe, expect, it } from 'vitest';
import { durationsFor, models, offersFor, providerIds, providers } from '@/lib/catalog';
import {
  countsFor,
  findModel,
  fitSettings,
  modeIds,
  problem,
  requiredPhoto,
  settingsSchema,
} from '@/lib/studio';
import { promptCapacity, renderPrompt } from '@/lib/prompts';

describe('studio controls', () => {
  it('keeps six modes and rejects unknown setting fields', () => {
    expect(modeIds).toEqual(['free', 'selfies', 'photoshoot', 'video', 'edit', 'remix']);
    const settings = fitSettings({});
    expect(settingsSchema.safeParse({ ...settings, extra: true }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, mode: 'unknown' }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, provider: 'other' }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, count: 5 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, seconds: -1 }).success).toBe(false);
  });

  it('keeps models unique and every provider reachable', () => {
    expect(new Set(models.map((m) => m.id)).size).toBe(models.length);
    for (const id of providerIds) {
      expect(providers[id].url).toMatch(/^https:\/\//);
      expect(models.some((m) => m.providers.includes(id))).toBe(true);
    }
  });

  it('chooses a compatible model, count, resolution and duration when switching modes', () => {
    expect(fitSettings({ mode: 'free' }, ['google']).provider).toBe('google');
    const original = fitSettings({ provider: 'openai', resolution: '2K', ratio: '16:9' });
    expect(original).toMatchObject({ resolution: '1K', ratio: '1:1' });
    const next = fitSettings({ ...original, mode: 'video', seconds: 50, count: 4 }, ['google']);
    expect(next).toMatchObject({ provider: 'google', model: 'gemini-omni-1.2-flash', count: 1 });
    expect(problem({ ...next, prompt: 'Water ripples' }, 0)).toBeNull();
    expect(problem({ ...next, seconds: 50, prompt: 'Water ripples' }, 0)).toMatch(/duration/);
    expect(
      durationsFor(
        models.find((m) => m.id === 'veo-3.1')!,
        '1080p',
      ),
    ).toEqual([8]);
    expect(countsFor('photoshoot')).toEqual([2, 3, 4]);
  });

  it.each(modeIds)('validates %s and leaves room for mode instructions', (mode) => {
    const settings = fitSettings({ mode, provider: 'runway', prompt: 'A ceramic bowl', count: 3 });
    const model = findModel(settings)!;
    const refs = requiredPhoto(mode) ? 1 : 0;
    expect(problem(settings, refs)).toBeNull();
    if (refs) expect(problem(settings, 0)).toMatch(/image/);
    expect(problem(settings, model.maxReferences + 1)).toMatch(/extra/);
    const capacity = promptCapacity(settings, model.promptLimit);
    const prompt = 'a'.repeat(capacity);
    expect(problem({ ...settings, prompt }, refs)).toBeNull();
    expect(problem({ ...settings, prompt: prompt + 'b' }, refs)).toMatch(/Shorten/);
    for (let i = 0; i < settings.count; i++) {
      const sent = renderPrompt({ ...settings, prompt }, i);
      expect(sent).toContain(prompt);
      expect(sent.length).toBeLessThanOrEqual(model.promptLimit);
    }
  });

  it('distinguishes series frames and remix strengths', () => {
    const shoot = fitSettings({ mode: 'photoshoot', count: 4 });
    const frames = Array.from({ length: 4 }, (_, i) => renderPrompt(shoot, i));
    expect(new Set(frames).size).toBe(4);
    const remix = fitSettings({ mode: 'remix' });
    expect(renderPrompt(remix, 0)).not.toBe(renderPrompt({ ...remix, strength: 'Subtle' }, 0));
  });

  it('blocks incompatible and unsupported combinations even when the form is bypassed', () => {
    const settings = fitSettings({ prompt: 'A red canoe' });
    expect(problem({ ...settings, provider: 'runway' }, 0)).toMatch(/compatible/);
    expect(problem({ ...settings, resolution: '20K' }, 0)).toMatch(/resolution/);
    expect(problem({ ...settings, mode: 'photoshoot', count: 1 }, 1)).toMatch(/count/);
    expect(problem({ ...settings, prompt: '    ' }, 0)).toMatch(/prompt/);
    expect(problem({ ...settings, mode: 'edit' }, 2)).toMatch(/extra/);
    expect(offersFor('openai', 'video')).toHaveLength(0);
  });
});
