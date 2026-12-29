import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TextModel } from '../contracts';
import { defineProviderModule, type ProviderModule } from '../kit/provider-module';
const ORIGINAL_ENV = { ...process.env };
function textResponse(text: string): Response {
  return Response.json({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }] });
}
function fixedModel(name: string, answer: () => Promise<string>): TextModel {
  return { name, generate: answer };
}
function geminiModule(id: 'poyo' | 'replicate', model: TextModel, configured = true): ProviderModule {
  return defineProviderModule({
    id,
    label: id,
    credentialEnv: [`${id.toUpperCase()}_KEY`],
    isConfigured: () => configured,
    text: { gemini: () => model },
  });
}
describe('createTextModels over the installed modules', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });
  it('supports direct rendering without a planning provider', async () => {
    delete process.env.POYO_API_KEY;
    delete process.env.REPLICATE_API_TOKEN;
    const { createTextModels } = await import('./index');
    const models = createTextModels({ fetch: vi.fn<typeof fetch>() });
    expect(await models.geminiModels()).toEqual([]);
    await expect(models.gemini.generate({ prompt: 'test', format: 'text' })).rejects.toThrow(/not configured/);
  });
  it('chains Gemini across PoYo then Replicate, and serves deepseek', async () => {
    process.env.POYO_API_KEY = 'poyo-key';
    process.env.REPLICATE_API_TOKEN = 'replicate-token';
    process.env.DEEPSEEK_API_KEY = 'ds-key';
    const { createTextModels } = await import('./index');
    const models = createTextModels({ fetch: vi.fn() as unknown as typeof fetch });
    expect(models.gemini.name).toBe('poyo-gemini -> replicate-gemini');
    expect((await models.geminiModels()).map((model) => model.name)).toEqual(['poyo-gemini', 'replicate-gemini']);
    expect(models.deepseek.name).toBe('deepseek');
  });
  it('wires the PoYo client to the configured base URL and model', async () => {
    process.env.POYO_API_KEY = 'poyo-key';
    process.env.REPLICATE_API_TOKEN = 'replicate-token';
    process.env.POYO_GEMINI_BASE_URL = 'https://poyo.example.test';
    process.env.POYO_GEMINI_MODEL = 'gemini-custom';
    const { createTextModels } = await import('./index');
    const fetchImpl = vi.fn<typeof fetch>(async () => textResponse('hello'));
    const models = createTextModels({ fetch: fetchImpl });
    await models.gemini.generate({ prompt: 'hi', format: 'text' });
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://poyo.example.test/v1beta/models/gemini-custom:generateContent',
      expect.anything(),
    );
  });
  it('fails deepseek clearly when DEEPSEEK_API_KEY is not set', async () => {
    process.env.POYO_API_KEY = 'poyo-key';
    delete process.env.DEEPSEEK_API_KEY;
    const { createTextModels } = await import('./index');
    const models = createTextModels({ fetch: vi.fn() as unknown as typeof fetch });
    await expect(models.deepseek.generate({ prompt: 'hi', format: 'text' })).rejects.toThrow(/not configured/);
  });
});
describe('createTextModels routing', () => {
  it("tries Gemini providers in the admin's order, skipping a switched-off one", async () => {
    const { createTextModels } = await import('./index');
    const poyo = fixedModel('poyo-gemini', async () => 'from poyo');
    const replicate = fixedModel('replicate-gemini', async () => 'from replicate');
    const settings = [
      { provider: 'replicate' as const, enabled: true, priority: 0 },
      { provider: 'poyo' as const, enabled: false, priority: 1 },
    ];
    const models = createTextModels({
      fetch: vi.fn() as unknown as typeof fetch,
      modules: [geminiModule('poyo', poyo), geminiModule('replicate', replicate)],
      routing: { routing: async () => settings },
    });
    expect(await models.gemini.generate({ prompt: 'hi', format: 'text' })).toBe('from replicate');
    expect((await models.geminiModels()).map((model) => model.name)).toEqual(['replicate-gemini']);
  });
  it('leaves out a module whose credentials are missing', async () => {
    const { createTextModels } = await import('./index');
    const poyo = fixedModel('poyo-gemini', async () => 'from poyo');
    const replicate = fixedModel('replicate-gemini', async () => 'from replicate');
    const models = createTextModels({
      fetch: vi.fn() as unknown as typeof fetch,
      modules: [geminiModule('poyo', poyo, false), geminiModule('replicate', replicate)],
    });
    expect(models.gemini.name).toBe('replicate-gemini');
  });
});
