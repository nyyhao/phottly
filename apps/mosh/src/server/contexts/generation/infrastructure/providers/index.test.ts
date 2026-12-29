import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_MODEL_KEYS, VIDEO_MODEL_KEYS } from '../../domain/models/model-keys';
import type { RenderControl } from './contracts';
import type { FetchLike } from './kit/http';
async function freshIndex() {
  vi.resetModules();
  return import('./index');
}
function isAppErrorOfKind(error: unknown, kind: string): boolean {
  return (
    error instanceof Error &&
    error.name === 'AppError' &&
    (
      error as unknown as {
        kind?: string;
      }
    ).kind === kind
  );
}
function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}
function noopControl(): RenderControl {
  return { resume: null, onSubmitted: async () => undefined };
}
function routedFetch(): FetchLike {
  return vi.fn().mockImplementation((url: string) => {
    if (url.includes('poyo.ai')) {
      if (url.includes('/submit'))
        return Promise.resolve(jsonResponse(200, { code: 200, data: { task_id: 'poyo-1' } }));
      return Promise.resolve(
        jsonResponse(200, {
          code: 200,
          data: { status: 'finished', files: [{ file_url: 'https://out/poyo.png' }] },
        }),
      );
    }
    if (url.includes('createTask'))
      return Promise.resolve(jsonResponse(200, { code: 200, data: { taskId: 'kie-1' } }));
    return Promise.resolve(jsonResponse(200, { data: { state: 'success', resultUrls: ['https://out/kie.png'] } }));
  });
}
beforeEach(() => {
  vi.stubEnv('POYO_API_KEY', 'poyo-key');
  vi.stubEnv('KIE_API_KEY', 'kie-key');
});
afterEach(() => {
  vi.unstubAllEnvs();
});
const imageRequest = { prompt: 'x', referenceUrls: [], aspectRatio: '1:1', resolution: '1K' } as const;
function routing(
  settings: readonly {
    provider: 'poyo' | 'kie';
    enabled: boolean;
    priority: number;
  }[],
) {
  return { routing: async () => settings };
}
describe('image models', () => {
  it('returns a model for every catalog image key', async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).imageModels;
    for (const key of IMAGE_MODEL_KEYS) {
      expect(models[key].key).toBe(key);
    }
  });
  it('renders through PoYo when both keys are configured', async () => {
    const { createProviderModels } = await freshIndex();
    const fetchImpl = routedFetch();
    const models = createProviderModels({ fetch: fetchImpl }).imageModels;
    const result = await models['nano-banana-2'].render(
      { prompt: 'x', referenceUrls: [], aspectRatio: '1:1', resolution: '1K' },
      noopControl(),
    );
    expect(result).toMatchObject({ kind: 'output', url: 'https://out/poyo.png' });
  });
  it('skips straight to Kie when POYO_API_KEY is not configured', async () => {
    vi.stubEnv('POYO_API_KEY', '');
    const { createProviderModels } = await freshIndex();
    const fetchImpl = routedFetch();
    const models = createProviderModels({ fetch: fetchImpl }).imageModels;
    const result = await models['nano-banana-2'].render(
      { prompt: 'x', referenceUrls: [], aspectRatio: '1:1', resolution: '1K' },
      noopControl(),
    );
    expect(result).toMatchObject({
      kind: 'output',
      url: 'https://out/kie.png',
      task: { provider: 'kie', isFallback: true },
    });
    const calledUrls = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0] as string);
    expect(calledUrls.some((url) => url.includes('poyo.ai'))).toBe(false);
  });
  it('throws an internal AppError when neither key is configured', async () => {
    vi.stubEnv('POYO_API_KEY', '');
    vi.stubEnv('KIE_API_KEY', '');
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).imageModels;
    const error = await models['nano-banana-2']
      .render({ prompt: 'x', referenceUrls: [], aspectRatio: '1:1', resolution: '1K' }, noopControl())
      .catch((e: unknown) => e);
    expect(isAppErrorOfKind(error, 'internal')).toBe(true);
  });
  it('skips a provider an admin switched off, without marking the next one a fallback', async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({
      fetch: routedFetch(),
      routing: routing([{ provider: 'poyo', enabled: false, priority: 0 }]),
    }).imageModels;
    const result = await models['nano-banana-2'].render(imageRequest, noopControl());
    expect(result).toMatchObject({ kind: 'output', task: { provider: 'kie', isFallback: false } });
  });
  it("follows the admin's priority order", async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({
      fetch: routedFetch(),
      routing: routing([
        { provider: 'kie', enabled: true, priority: 0 },
        { provider: 'poyo', enabled: true, priority: 1 },
      ]),
    }).imageModels;
    const result = await models['nano-banana-2'].render(imageRequest, noopControl());
    expect(result).toMatchObject({
      kind: 'output',
      url: 'https://out/kie.png',
      task: { provider: 'kie', isFallback: false },
    });
  });
});
describe('video models', () => {
  it('returns a model for every catalog video key', async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).videoModels;
    for (const key of VIDEO_MODEL_KEYS) {
      expect(models[key].key).toBe(key);
    }
  });
  it('runs Kling std on Kie directly as the primary, not as a fallback', async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).videoModels;
    const result = await models['kling-3-0-video'].render(
      { prompt: 'x', startFrameUrl: null, aspectRatio: '9:16', quality: 'std', durationSeconds: 6 },
      noopControl(),
    );
    expect(result).toMatchObject({ task: { provider: 'kie', isFallback: false } });
  });
  it('runs Kling 4K through PoYo first, falling back to Kie only on failure', async () => {
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).videoModels;
    const result = await models['kling-3-0-video'].render(
      { prompt: 'x', startFrameUrl: null, aspectRatio: '9:16', quality: '4K', durationSeconds: 6 },
      noopControl(),
    );
    expect(result).toMatchObject({ task: { provider: 'poyo', isFallback: false } });
  });
  it('throws an internal AppError for a Kie-only model when KIE_API_KEY is missing', async () => {
    vi.stubEnv('KIE_API_KEY', '');
    const { createProviderModels } = await freshIndex();
    const models = createProviderModels({ fetch: routedFetch() }).videoModels;
    const error = await models['seedance-2']
      .render(
        { prompt: 'x', startFrameUrl: null, aspectRatio: '9:16', quality: '720p', durationSeconds: 5 },
        noopControl(),
      )
      .catch((e: unknown) => e);
    expect(isAppErrorOfKind(error, 'internal')).toBe(true);
  });
});
describe('providersConfig', () => {
  it("applies today's defaults when nothing else is configured", async () => {
    const { providersConfig } = await freshIndex();
    expect(providersConfig().PROVIDER_HTTP_TIMEOUT_MS).toBe(30000);
  });
  it('fails clearly when an override is malformed', async () => {
    vi.stubEnv('PROVIDER_HTTP_TIMEOUT_MS', 'soon');
    const { providersConfig } = await freshIndex();
    expect(() => providersConfig()).toThrow(/Invalid providers configuration/);
  });
});
describe('providerGroupLimits', () => {
  it("applies today's defaults and reflects an override per group", async () => {
    vi.stubEnv('PROVIDER_CONCURRENCY_KLING_VIDEO', '2');
    const { providerGroupLimits } = await freshIndex();
    expect(providerGroupLimits()).toEqual({ image: 8, kling_video: 2, seedance_video: 4, grok_video: 4 });
  });
});
describe('createProviderDirectory', () => {
  it('describes each installed module: whether it is configured and what it serves', async () => {
    vi.stubEnv('KIE_API_KEY', '');
    const { createProviderDirectory } = await freshIndex();
    const byId = new Map(
      createProviderDirectory()
        .list()
        .map((entry) => [entry.id, entry]),
    );
    expect(byId.get('poyo')).toMatchObject({
      configured: true,
      videoModels: ['kling-3-0-video', 'seedance-2-5', 'grok-imagine-1-5'],
      textModels: ['gemini'],
    });
    expect(byId.get('kie')).toMatchObject({ configured: false, credentialEnv: ['KIE_API_KEY'] });
    expect(byId.get('kie')?.imageModels).toEqual([
      'nano-banana-2',
      'nano-banana-2-lite',
      'nano-banana-pro',
      'gpt-image-2',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
    ]);
    expect(byId.get('fal')?.imageModels).toContain('nano-banana-3');
    expect(byId.get('wavespeed')?.videoModels).toContain('seedance-2-6-flash');
    expect(new Set([...byId.values()].flatMap((m) => m.imageModels))).toEqual(new Set(IMAGE_MODEL_KEYS));
    expect(new Set([...byId.values()].flatMap((m) => m.videoModels))).toEqual(new Set(VIDEO_MODEL_KEYS));
  });
});
describe('expectedProviderOf', () => {
  it('names the first installed module that serves the model', async () => {
    const { expectedProviderOf } = await freshIndex();
    expect(expectedProviderOf('nano-banana-2')).toBe('poyo');
    expect(expectedProviderOf('seedance-2')).toBe('kie');
  });
});
