import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FetchLike } from './kit/http';
import { falImages, falVideos } from './fal/requests';
import { waveSpeedImages, waveSpeedVideos } from './wavespeed/requests';

const image = { prompt: 'Blue water', resolution: '1K', aspectRatio: '4:3', referenceUrls: [] } as const;
const frame = 'https://images.example.org/stream.jpg';
const video = {
  prompt: 'Camera moving slowly',
  quality: '720p',
  aspectRatio: '16:9',
  startFrameUrl: null,
  durationSeconds: 24,
} as const;
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
async function clients(fetch: FetchLike) {
  vi.resetModules();
  vi.stubEnv('WAVESPEED_API_KEY', 'wave-test');
  vi.stubEnv('FAL_KEY', 'fal-test');
  const { falModule } = await import('./fal/module');
  const { waveSpeedModule } = await import('./wavespeed/module');
  const deps = { fetch, httpTimeoutMs: 2000 };
  return { fal: falModule.tasks!.createClient(deps), wave: waveSpeedModule.tasks!.createClient(deps) };
}
afterEach(() => vi.unstubAllEnvs());
describe('model request formats', () => {
  it('switches endpoints when references are supplied', () => {
    expect(falImages['nano-banana-3']!(image)).toMatchObject({
      model: 'google/nano-banana-3',
      input: { resolution: '1K' },
    });
    const edit = { ...image, referenceUrls: [frame] };
    expect(falImages['nano-banana-3']!(edit)).toMatchObject({
      model: 'google/nano-banana-3/edit',
      input: { image_urls: [frame] },
    });
    expect(waveSpeedImages['nano-banana-3']!(edit)).toMatchObject({
      model: 'google/nano-banana-3/edit',
      input: { images: [frame], resolution: '1k' },
    });
    expect(falImages['gpt-image-2-6-flare']!(edit)).toMatchObject({
      model: 'openai/gpt-image-2.6/flare/edit',
      input: { image_urls: [frame], image_size: { width: 1280, height: 960 } },
    });
    expect(waveSpeedImages['gpt-image-2-6-sunburst']!(image)).toMatchObject({
      model: 'openai/gpt-image-2.6-sunburst/text-to-image',
      input: { quality: 'medium' },
    });
  });
  it('keeps the start frame and duration in the provider-specific fields', () => {
    expect(waveSpeedVideos['seedance-2-6-flash']!(video)).toMatchObject({
      model: 'bytedance/seedance-2.6-flash/text-to-video',
      input: { duration: 24, aspect_ratio: '16:9', generate_audio: false },
    });
    const motion = { ...video, startFrameUrl: frame };
    expect(waveSpeedVideos['seedance-2-6']!(motion)).toEqual({
      model: 'bytedance/seedance-2.6/image-to-video',
      input: { prompt: video.prompt, duration: 24, resolution: '720p', image: frame, generate_audio: false },
    });
    expect(falVideos['seedance-2-6']!(motion)).toMatchObject({
      model: 'bytedance/seedance-2.6/image-to-video',
      input: { duration: '24', aspect_ratio: 'auto', image_url: frame, generate_audio: false },
    });
    expect(falVideos['kling-3-0-video']!({ ...motion, quality: 'pro', durationSeconds: 6 })).toMatchObject({
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      input: { start_image_url: frame },
    });
    expect(falVideos['kling-3-0-video']!({ ...motion, quality: '4K' })).toBeNull();
  });
});
describe('provider queues', () => {
  it('submits to fal, polls the owner and app, then retrieves the video', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(respond({ request_id: 'clip-1', response_url: 'https://example.org/ignored' }))
      .mockResolvedValueOnce(respond({ status: 'IN_PROGRESS' }))
      .mockResolvedValueOnce(respond({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(respond({ video: { url: frame } }));
    const { fal } = await clients(fetch);
    const id = await fal.submit('bytedance/seedance-2.6/text-to-video', { prompt: video.prompt });
    expect(id).toBe('bytedance/seedance-2.6/requests/clip-1');
    expect(await fal.status(id)).toEqual({ kind: 'pending' });
    expect(await fal.status(id)).toEqual({ kind: 'succeeded', urls: [frame] });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(
      ['bytedance/seedance-2.6/text-to-video', id + '/status', id + '/status', id].map(
        (path) => 'https://queue.fal.run/' + path,
      ),
    );
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Key fal-test');
  });
  it('resumes a WaveSpeed prediction using the stored ID', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(respond({ code: 200, data: { id: 'predict-1' } }))
      .mockResolvedValueOnce(respond({ code: 200, data: { status: 'processing' } }))
      .mockResolvedValueOnce(respond({ code: 200, data: { status: 'completed', outputs: [frame] } }));
    const { wave } = await clients(fetch);
    const id = await wave.submit('google/nano-banana-3/edit', { images: [frame] });
    expect(await wave.status(id)).toEqual({ kind: 'pending' });
    expect(await wave.status(id)).toEqual({ kind: 'succeeded', urls: [frame] });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer wave-test');
    expect(fetch.mock.calls[2][0]).toBe('https://api.wavespeed.ai/api/v3/predictions/predict-1/result');
  });
  it('does not send credentials to an invalid stored task path', async () => {
    const fetch = vi.fn();
    const { wave, fal } = await clients(fetch);
    for (const client of [fal, wave])
      expect(await client.status('invalid/task')).toMatchObject({ kind: 'failed' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('propagates provider refusals and redacts failed requests', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(respond({ error: 'provider message' }, 422))
      .mockResolvedValueOnce(respond({ code: 200, data: { status: 'failed', error: 'provider message' } }));
    const { wave, fal } = await clients(fetch);
    await expect(fal.submit('google/nano-banana-3', {})).rejects.toThrow('Provider declined');
    expect(await wave.status('task-3')).toEqual({
      kind: 'failed',
      refusedByProvider: true,
      detail: 'Provider declined the request.',
    });
  });
});
