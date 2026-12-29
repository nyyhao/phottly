import type { VideoRenderRequest } from '../contracts';
const KLING_MAX_PROMPT_LENGTH = 5000;
export type KlingMode = 'std' | 'pro' | '4K';
export function klingMode(quality: VideoRenderRequest['quality']): KlingMode {
  if (quality === '4K') return '4K';
  if (quality === 'pro') return 'pro';
  return 'std';
}
function klingDuration(durationSeconds: number): '6' | '7' | '8' {
  if (durationSeconds === 7) return '7';
  if (durationSeconds === 8) return '8';
  return '6';
}
export function klingInput(request: VideoRenderRequest): Record<string, unknown> {
  const input: Record<string, unknown> = {
    prompt: request.prompt.slice(0, KLING_MAX_PROMPT_LENGTH),
    mode: klingMode(request.quality),
    duration: klingDuration(request.durationSeconds),
    sound: false,
    multi_shots: false,
  };
  if (request.startFrameUrl) {
    input.image_urls = [request.startFrameUrl];
  } else if (request.aspectRatio) {
    input.aspect_ratio = request.aspectRatio;
  }
  return input;
}
export type SeedanceVariant = 'seedance-2' | 'seedance-2-fast';
const SEEDANCE_MAX_PROMPT_LENGTH = 5000;
const SEEDANCE_ASPECT_RATIOS = new Set(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
const SEEDANCE_RESOLUTIONS: Readonly<Record<SeedanceVariant, ReadonlySet<string>>> = {
  'seedance-2': new Set(['480p', '720p', '1080p']),
  'seedance-2-fast': new Set(['480p', '720p']),
};
function seedanceDuration(durationSeconds: number): number {
  return Math.min(Math.max(Math.round(durationSeconds), 4), 15);
}
export function seedanceInput(variant: SeedanceVariant, request: VideoRenderRequest): Record<string, unknown> {
  const input: Record<string, unknown> = {
    prompt: request.prompt.slice(0, SEEDANCE_MAX_PROMPT_LENGTH),
    aspect_ratio: SEEDANCE_ASPECT_RATIOS.has(request.aspectRatio) ? request.aspectRatio : '9:16',
    duration: seedanceDuration(request.durationSeconds),
    resolution: SEEDANCE_RESOLUTIONS[variant].has(request.quality) ? request.quality : '720p',
    generate_audio: false,
    web_search: false,
  };
  if (request.startFrameUrl) {
    input.first_frame_url = request.startFrameUrl;
  }
  return input;
}
const SEEDANCE_2_5_RESOLUTIONS = new Set(['480p', '720p', '1080p']);
function seedance25Duration(durationSeconds: number): number {
  return Math.min(Math.max(Math.round(durationSeconds), 4), 30);
}
export function seedance25Input(request: VideoRenderRequest): Record<string, unknown> {
  return {
    prompt: request.prompt.slice(0, SEEDANCE_MAX_PROMPT_LENGTH),
    aspect_ratio: SEEDANCE_ASPECT_RATIOS.has(request.aspectRatio) ? request.aspectRatio : '9:16',
    duration: seedance25Duration(request.durationSeconds),
    resolution: SEEDANCE_2_5_RESOLUTIONS.has(request.quality) ? request.quality : '720p',
    generate_audio: false,
  };
}
const GROK_IMAGINE_MAX_PROMPT_LENGTH = 4096;
const GROK_IMAGINE_ASPECT_RATIOS = new Set(['16:9', '9:16', '1:1', '3:2', '2:3']);
const GROK_IMAGINE_RESOLUTIONS = new Set(['480p', '720p', '1080p']);
function grokImagineDuration(durationSeconds: number): number {
  return Math.min(Math.max(Math.round(durationSeconds), 1), 15);
}
export function grokImagineInput(request: VideoRenderRequest): Record<string, unknown> {
  const input: Record<string, unknown> = {
    prompt: request.prompt.slice(0, GROK_IMAGINE_MAX_PROMPT_LENGTH),
    resolution: GROK_IMAGINE_RESOLUTIONS.has(request.quality) ? request.quality : '720p',
    duration: grokImagineDuration(request.durationSeconds),
  };
  if (request.startFrameUrl) {
    input.image_urls = [request.startFrameUrl];
  } else {
    input.aspect_ratio = GROK_IMAGINE_ASPECT_RATIOS.has(request.aspectRatio) ? request.aspectRatio : '9:16';
  }
  return input;
}
