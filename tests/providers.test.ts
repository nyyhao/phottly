import { describe, expect, it, vi } from 'vitest';
import { models, providerIds, type Provider } from '@/lib/catalog';
import { fitSettings, problem } from '@/lib/studio';
import { poll } from '@/server/providers/poll';
import { prepareReferences } from '@/server/providers/references';
import { falRequest, kieRequest, poyoRequest, waveSpeedRequest } from '@/server/providers/requests';
import { submit } from '@/server/providers/submit';
import { requestJson, type Client, type Json, type Transport } from '@/server/providers/http';

const key = 'local-fixture';
const file = 'https://media.example.org/result';
const image = Buffer.from('local-image');
const encoded = image.toString('base64');
const prompt = 'A small sailboat';
const id = 'task-12_34';
const hosts: Record<Provider, string> = {
  ideogram: 'api.ideogram.ai',
  wavespeed: 'api.wavespeed.ai',
  fal: 'queue.fal.run',
  kie: 'api.kie.ai',
  poyo: 'api.poyo.ai',
  replicate: 'api.replicate.com',
  openai: 'api.openai.com',
  google: 'generativelanguage.googleapis.com',
  runway: 'api.dev.runwayml.com',
  xai: 'api.grok.com',
  bfl: 'api.bfl.ai',
};

function reply(...values: unknown[]) {
  return vi.fn<Transport>(async () => {
    if (!values.length) throw new Error('Unexpected request');
    const value = values.shift();
    return value instanceof Response ? value : Response.json(value);
  });
}

function accepted(provider: Provider, video: boolean) {
  switch (provider) {
    case 'wavespeed':
      return { code: 200, data: { id } };
    case 'fal':
      return { request_id: id };
    case 'kie':
      return { code: 200, data: { taskId: id } };
    case 'poyo':
      return { code: 200, data: { task_id: id } };
    case 'replicate':
    case 'bfl':
    case 'runway':
      return { id };
    case 'google':
      return {
        status: 'completed',
        steps: [
          { type: 'user_input', content: [{ type: 'image', data: 'ignore' }] },
          { type: 'model_output', content: [{ type: video ? 'video' : 'image', data: encoded }] },
        ],
      };
    case 'ideogram':
      return { data: [{ url: file }] };
    case 'openai':
      return { data: [{ b64_json: encoded }] };
    case 'xai':
      return video ? { request_id: id } : { data: [{ url: file }] };
  }
}

function checkAuth(provider: Provider, options: RequestInit) {
  const headers = new Headers(options.headers);
  expect(options.redirect).toBe('error');
  expect(options.cache).toBe('no-store');
  expect(options.signal).toBeInstanceOf(AbortSignal);
  if (provider === 'google') expect(headers.get('x-goog-api-key')).toBe(key);
  else if (provider === 'ideogram') expect(headers.get('api-key')).toBe(key);
  else if (provider === 'bfl') expect(headers.get('x-key')).toBe(key);
  else expect(headers.get('authorization')).toBe((provider === 'fal' ? 'Key ' : 'Bearer ') + key);
}

const routes = models.flatMap((model) =>
  model.providers.flatMap((provider) => [
    { model: model.id, provider, kind: model.kind, reference: false },
    { model: model.id, provider, kind: model.kind, reference: true },
  ]),
);

describe('submission contracts', () => {
  it.each(routes)(
    '$provider / $model with reference=$reference',
    async ({ provider, model, kind, reference }) => {
      const video = kind === 'video';
      const settings = fitSettings({
        provider,
        model,
        prompt,
        mode: video ? 'video' : reference ? 'edit' : 'free',
      });
      expect(settings.model).toBe(model);
      expect(problem(settings, reference ? 1 : 0)).toBeNull();
      const fetch = reply(accepted(provider, video));
      const files = reference ? [image] : [];
      const embedded = ['fal', 'google', 'runway', 'xai', 'bfl', 'openai', 'ideogram'].includes(provider);
      const images = embedded
        ? await prepareReferences({ fetch, key }, provider, files)
        : reference
          ? [file]
          : [];
      const result = await submit({ key, fetch }, settings, images, files);
      expect(fetch).toHaveBeenCalledOnce();
      const [url, options] = fetch.mock.calls[0]!;
      expect(new URL(url).origin).toBe('https://' + hosts[provider]);
      expect(url).not.toContain(key);
      expect(url).not.toContain('undefined');
      expect(options.method).toBe('POST');
      checkAuth(provider, options);
      if (provider === 'ideogram' && reference) {
        expect(url).toBe('https://api.ideogram.ai/v2/image/generate/ideogram-4-6');
        const form = options.body as FormData;
        expect(form.get('images')).toBeInstanceOf(Blob);
        expect(form.get('prompt')).toBe(prompt);
      } else if (provider === 'openai' && reference) {
        expect(url).toMatch(/\/images\/edits$/);
        const form = options.body as FormData;
        expect(form.get('model')).toBe(model);
        expect(form.get('prompt')).toBe(prompt);
        expect(form.get('image[]')).toBeInstanceOf(Blob);
      } else {
        const payload = String(options.body);
        expect(payload).toContain(prompt);
        expect(payload).not.toContain(key);
        if (reference) expect(payload).toContain(embedded ? encoded : file);
        if (provider === 'google')
          expect(JSON.parse(payload)).toMatchObject({ store: false, response_format: { type: kind } });
      }
      if (provider === 'openai' || provider === 'google')
        expect(result).toEqual({ kind: 'bytes', bytes: image });
      else if (provider === 'ideogram' || (provider === 'xai' && !video))
        expect(result).toEqual({ kind: 'url', url: file });
      else expect(result).toMatchObject({ kind: 'queued', task: { id } });
    },
  );

  it('uses frame-specific adapters and preserves reference lists', () => {
    const r = { ...fitSettings({ mode: 'video', model: 'seedance-2.6', prompt }), images: [file] };
    expect(falRequest(r)).toMatchObject({
      model: 'bytedance/seedance-2.6/image-to-video',
      input: { image_url: file, aspect_ratio: 'auto', duration: '5' },
    });
    expect(waveSpeedRequest(r)).toMatchObject({
      model: 'bytedance/seedance-2.6/image-to-video',
      input: { image: file, duration: 5 },
    });
    expect(waveSpeedRequest(r).input).not.toHaveProperty('aspect_ratio');
    expect(kieRequest(r)).toMatchObject({
      model: 'bytedance/seedance-2-6',
      input: { first_frame_url: file, aspect_ratio: 'adaptive' },
    });
    expect(poyoRequest({ ...r, mode: 'edit', model: 'nano-banana-pro' })).toMatchObject({
      model: 'nano-banana-pro-edit',
      input: { image_urls: [file] },
    });
    expect(kieRequest({ ...r, mode: 'edit', model: 'gpt-image-2.6-flare' })).toMatchObject({
      model: 'gpt-image-2-6/flare-image-to-image',
      input: { input_urls: [file] },
    });
  });

  it('keeps only the provider-owned fal queue and BFL region', async () => {
    const base = fitSettings({ provider: 'fal', model: 'nano-banana-3', prompt });
    const options = {
      request_id: id,
      response_url: `https://queue.fal.run/google/nano-banana-3/requests/${id}`,
    };
    const fetch = reply(
      options,
      { ...options, response_url: file },
      { id, polling_url: `https://api.eu1.bfl.ai/v1/get_result?id=${id}` },
      { id, polling_url: file },
    );
    expect(await submit({ key, fetch }, base, [file], [])).toMatchObject({
      task: { path: `/google/nano-banana-3/requests/${id}` },
    });
    await expect(submit({ key, fetch }, base, [], [])).rejects.toMatchObject({ status: 502 });
    const bfl = fitSettings({ provider: 'bfl', prompt });
    expect(await submit({ key, fetch }, bfl, [], [])).toMatchObject({
      task: { path: 'https://api.eu1.bfl.ai' },
    });
    await expect(submit({ key, fetch }, bfl, [], [])).rejects.toMatchObject({ status: 502 });
  });
});

describe('media uploads', () => {
  it('uploads to a WaveSpeed ticket with only signed headers', async () => {
    const target = 'https://uploads.example.org/temporary';
    const headers = { 'Content-Type': 'image/jpeg', 'If-None-Match': '*' };
    const fetch = reply({
      code: 200,
      data: { upload: { url: target, method: 'PUT', headers }, download_url: file },
    });
    const put = vi.fn(async () => {});
    expect(await prepareReferences({ key, fetch }, 'wavespeed', [image], put)).toEqual([file]);
    expect(put).toHaveBeenCalledWith(target, image, headers);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.wavespeed.ai/api/v3/media/uploads');
    expect(JSON.parse(String(init.body))).toMatchObject({ content_type: 'image/jpeg', size: image.length });
  });

  it('rejects unexpected upload headers and untrusted links', async () => {
    const fetch = reply(
      {
        code: 200,
        data: {
          upload: { url: file, method: 'PUT', headers: { Authorization: 'invalid' } },
          download_url: file,
        },
      },
      { code: 200, data: { downloadUrl: 'http://example.org/photo' } },
    );
    const put = vi.fn(async () => {});
    await expect(prepareReferences({ key, fetch }, 'wavespeed', [image], put)).rejects.toThrow();
    await expect(prepareReferences({ key, fetch }, 'kie', [image], put)).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ['kie', 'kieai.redpandaai.co', 'file', { code: 200, data: { downloadUrl: file } }],
    ['poyo', 'api.poyo.ai', 'file', { code: 200, data: { file_url: file } }],
    ['replicate', 'api.replicate.com', 'content', { urls: { get: file } }],
  ] as const)('sends multipart references to %s', async (provider, host, field, response) => {
    const fetch = reply(response);
    expect(await prepareReferences({ key, fetch }, provider, [image])).toEqual([file]);
    const [url, options] = fetch.mock.calls[0]!;
    expect(new URL(url).hostname).toBe(host);
    const form = options.body as FormData;
    expect((form.get(field) as File).type).toBe('image/jpeg');
    expect((form.get(field) as File).name).toBe('reference.jpg');
  });

  it('sends inline photo data only to providers that support it', async () => {
    const client = { fetch: reply(), key };
    for (const provider of providerIds) {
      if (['google', 'bfl'].includes(provider))
        expect(await prepareReferences(client, provider, [image])).toEqual([encoded]);
      if (['fal', 'runway', 'xai'].includes(provider))
        expect(await prepareReferences(client, provider, [image])).toEqual([
          'data:image/jpeg;base64,' + encoded,
        ]);
    }
    expect(await prepareReferences(client, 'openai', [image])).toEqual([]);
    expect(client.fetch).not.toHaveBeenCalled();
  });
});

const states: Partial<Record<Provider, [Json, Json[]]>> = {
  wavespeed: [{ data: { status: 'processing' } }, [{ data: { status: 'completed', outputs: [file] } }]],
  fal: [{ status: 'IN_PROGRESS' }, [{ status: 'COMPLETED' }, { images: [{ url: file }] }]],
  kie: [
    { code: 200, data: { state: 'waiting' } },
    [{ code: 200, data: { state: 'success', resultJson: JSON.stringify({ resultUrls: [file] }) } }],
  ],
  poyo: [{ data: { status: 'running' } }, [{ data: { status: 'finished', files: [{ file_url: file }] } }]],
  replicate: [{ status: 'starting' }, [{ status: 'succeeded', output: file }]],
  bfl: [{ status: 'Pending' }, [{ status: 'Ready', result: { sample: file } }]],
  runway: [{ status: 'THROTTLED' }, [{ status: 'SUCCEEDED', output: [file] }]],
  xai: [{ status: 'pending' }, [{ status: 'done', video: { url: file } }]],
};

describe('polling', () => {
  it.each(Object.keys(states) as Provider[])('reads pending and completed %s tasks', async (provider) => {
    const [waiting, ready] = states[provider]!;
    const fetch = reply(waiting, ...ready);
    const task = { id, path: provider === 'fal' ? `/google/nano-banana-3/requests/${id}` : undefined };
    expect(await poll({ key, fetch }, provider, task)).toEqual({ kind: 'pending' });
    expect(await poll({ key, fetch }, provider, task)).toEqual({ kind: 'url', url: file });
    for (const [url, options] of fetch.mock.calls) {
      expect(new URL(url).hostname).toBe(hosts[provider]);
      expect(url).toContain(id);
      expect(options.method).toBe('GET');
      checkAuth(provider, options);
    }
  });

  it('blocks malformed IDs, replacement origins, and private provider error details', async () => {
    const client: Client = { key, fetch: reply({ code: 400, message: 'raw response' }) };
    await expect(poll(client, 'kie', { id: '../wrong' })).rejects.toMatchObject({ status: 502 });
    await expect(poll(client, 'bfl', { id, path: file })).rejects.toMatchObject({ status: 502 });
    await expect(poll(client, 'fal', { id, path: file })).rejects.toMatchObject({ status: 502 });
    await expect(poll(client, 'kie', { id })).rejects.not.toThrow('raw response');
    expect(client.fetch).toHaveBeenCalledOnce();
  });

  it.each([
    [400, 502],
    [401, 409],
    [402, 502],
    [429, 429],
    [500, 503],
  ])('handles HTTP %i with a safe error', async (status, expected) => {
    const fetch = reply(new Response('private response body', { status }));
    await expect(requestJson({ key, fetch }, file)).rejects.toMatchObject({
      status: expected,
      message: expect.not.stringContaining('private'),
    });
  });
});
