import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { VIDEO_MODEL_KEYS, type VideoModelKey } from '../../../domain/models/model-keys';
import type { ProviderRenderResult, RenderControl, VideoModel, VideoRenderRequest } from '../contracts';
import type { Sleep } from '../kit/rate-limiter';
const render = promisify(execFile);
const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export type FakeVideoModelDeps = {
  readonly delayMs: number;
  readonly sleep?: Sleep;
};

async function fakeVideoDataUrl(request: VideoRenderRequest): Promise<string> {
  const sizes: Record<string, string> = {
    '16:9': '640x360',
    '1:1': '512x512',
    '3:4': '384x512',
    '4:3': '512x384',
    '21:9': '672x288',
  };
  const size = sizes[request.aspectRatio] ?? '360x640';
  const duration = Number.isFinite(request.durationSeconds)
    ? Math.min(30, Math.max(1, Math.round(request.durationSeconds)))
    : 3;
  const source = `gradients=size=${size}:rate=24:duration=${duration}:type=spiral:c0=0x291e60:c1=0xf62c93:c2=0xff9751:c3=0x291e60:n=4:speed=0.07:seed=9`;
  const { stdout } = await render(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      '-f',
      'lavfi',
      '-i',
      source,
      '-an',
      '-vcodec',
      'libx264',
      '-preset',
      'veryfast',
      '-threads',
      '2',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      'frag_keyframe+empty_moov',
      '-f',
      'mp4',
      'pipe:1',
    ],
    { encoding: 'buffer', timeout: 20000, maxBuffer: 4 * 1024 * 1024 },
  );
  return `data:video/mp4;base64,${stdout.toString('base64')}`;
}
async function fakeRender(
  key: VideoModelKey,
  request: VideoRenderRequest,
  control: RenderControl,
  deps: FakeVideoModelDeps,
): Promise<ProviderRenderResult> {
  const sleep = deps.sleep ?? defaultSleep;
  const task = control.resume ?? {
    provider: 'kie' as const,
    taskId: `fake-${key}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    isFallback: false,
  };
  if (!control.resume) await control.onSubmitted(task);
  if (deps.delayMs > 0) await sleep(deps.delayMs);
  const url = await fakeVideoDataUrl(request);
  return { kind: 'output', url, task };
}
export function createFakeVideoModels(deps: FakeVideoModelDeps): Record<VideoModelKey, VideoModel> {
  const models: Partial<Record<VideoModelKey, VideoModel>> = {};
  for (const key of VIDEO_MODEL_KEYS) {
    models[key] = { key, render: (request, control) => fakeRender(key, request, control, deps) };
  }
  return models as Record<VideoModelKey, VideoModel>;
}
