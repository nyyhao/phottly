import sharp from 'sharp';
import type { Clock } from '@/server/kernel/application/ports';
import { IMAGE_MODEL_KEYS, type ImageModelKey } from '../../../domain/models/model-keys';
import { fnv1a32 } from '../../modes/shared/random';
import type { ImageModel, ImageRenderRequest, ProviderRenderResult, RenderControl } from '../contracts';
import type { Sleep } from '../kit/rate-limiter';
const MAX_EDGE_PX = 896;
const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export type FakeImageModelDeps = {
  readonly delayMs: number;
  readonly clock?: Clock;
  readonly sleep?: Sleep;
};
function pixelsForAspectRatio(aspectRatio: string): {
  readonly width: number;
  readonly height: number;
} {
  const match = /^(\d+):(\d+)$/.exec(aspectRatio.trim());
  if (!match) return { width: MAX_EDGE_PX, height: MAX_EDGE_PX };
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (!(w > 0) || !(h > 0) || !Number.isFinite(w + h)) return { width: MAX_EDGE_PX, height: MAX_EDGE_PX };
  const scale = MAX_EDGE_PX / Math.max(w, h);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

const palettes = [
  ['#1b103e', '#ff58a6', '#fbd183', '#ffa26f', '#2b103e'],
  ['#112159', '#5088ee', '#c6ffff', '#6de9ef', '#12205c'],
  ['#2b1f5a', '#fb5941', '#fff087', '#d3456f', '#321139'],
  ['#211858', '#b58fff', '#ffdbe7', '#ffd583', '#341075'],
  ['#08233d', '#25a7ac', '#ffedb5', '#59e5ca', '#0b393a'],
  ['#340b46', '#ff3197', '#ffe4f9', '#ec2f60', '#360d57'],
  ['#141e49', '#7967fd', '#e9fbff', '#933ddd', '#180448'],
  ['#772438', '#fc7738', '#ffebb8', '#f69137', '#330e2e'],
] as const;
export async function previewImage(prompt: string, aspectRatio: string, variant = ''): Promise<Buffer> {
  const { width, height } = pixelsForAspectRatio(aspectRatio);
  const hash = fnv1a32(variant ? `${variant}:${prompt}` : prompt);
  const [top, sky, light, back, ink] = palettes[hash % palettes.length];
  const cx = Math.round(width * (0.34 + (hash % 33) / 100));
  const cy = Math.round(height * (0.3 + ((hash >> 8) & 15) / 100));
  const radius = Math.round(Math.min(width, height) * (0.13 + ((hash >>> 16) % 14) * 0.01));
  const ring =
    (hash >>> 13) % 3 === 1
      ? `<ellipse cx="${cx}" cy="${cy}" rx="${radius * 1.72}" ry="${radius * 0.18}" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${light}" stroke-width="${width * 0.005}"/>`
      : '';
  const moon =
    (hash >>> 20) % 2 === 0
      ? `<circle cx="${width * (cx < width * 0.5 ? 0.76 : 0.22)}" cy="${height * 0.16}" r="${radius * 0.23}" fill="${light}" opacity=".72"/>`
      : '';
  const stars = Array.from({ length: 38 }, (_, n) => {
    const value = fnv1a32(`${hash}-${n}`);
    return `<circle cx="${value % width}" cy="${((value % 991) / 991) * height * 0.43}" r="${0.6 + (value % 9) / 7}" fill="${light}" opacity=".72"/>`;
  }).join('');
  const slopes = Array.from({ length: 5 }, (_, n) => {
    const edge = height * (0.45 + n * 0.104);
    const peak = width * (0.16 + ((hash >>> (n * 4)) % 68) * 0.01);
    return `<path d="M0 ${edge} Q${peak * 0.4} ${edge - height * 0.19} ${peak} ${edge} T${width * 1.6} ${edge - height * 0.08}V${height}H0Z" fill="${n === 0 ? back : ink}" opacity="${0.26 + n * 0.18}"/>`;
  }).join('');
  const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".45" stop-color="${sky}"/><stop offset=".62" stop-color="${light}"/><stop offset="1" stop-color="${back}"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="${light}" stop-opacity=".85"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs>
 <rect width="100%" height="100%" fill="url(#sky)"/>${stars}
 <circle cx="${cx}" cy="${cy}" r="${radius * 2.7}" fill="url(#glow)"/>
 <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${light}"/>
 <circle cx="${cx}" cy="${cy}" r="${radius * 1.16}" fill="none" stroke="${light}" opacity=".6"/>
 ${ring}${moon}${slopes}</svg>`;
  return sharp(Buffer.from(scene)).png().toBuffer();
}
async function fakeImagePngDataUrl(request: ImageRenderRequest, taskId: string): Promise<string> {
  const bytes = await previewImage(request.prompt, request.aspectRatio, taskId);
  return `data:image/png;base64,${bytes.toString('base64')}`;
}
async function fakeRender(
  key: ImageModelKey,
  request: ImageRenderRequest,
  control: RenderControl,
  deps: FakeImageModelDeps,
): Promise<ProviderRenderResult> {
  const sleep = deps.sleep ?? defaultSleep;
  const task = control.resume ?? {
    provider: 'poyo' as const,
    taskId: `fake-${key}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    isFallback: false,
  };
  if (!control.resume) await control.onSubmitted(task);
  if (deps.delayMs > 0) await sleep(deps.delayMs);
  const url = await fakeImagePngDataUrl(request, task.taskId);
  return { kind: 'output', url, task };
}
export function createFakeImageModels(deps: FakeImageModelDeps): Record<ImageModelKey, ImageModel> {
  const models: Partial<Record<ImageModelKey, ImageModel>> = {};
  for (const key of IMAGE_MODEL_KEYS) {
    models[key] = { key, render: (request, control) => fakeRender(key, request, control, deps) };
  }
  return models as Record<ImageModelKey, ImageModel>;
}
