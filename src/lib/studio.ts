import { z } from 'zod';
import { unitCost, type Member, type Rates } from '@phottly/saas/shared';
import { promptCapacity } from './prompts';
import {
  durationsFor,
  offersFor,
  providerIds,
  ratios,
  type Model,
  type OutputKind,
  type Provider,
  type Ratio,
} from './catalog';

// Skip Zod's dynamic code probe under the studio's browser script policy.
if (typeof window !== 'undefined') z.config({ jitless: true });

export const modes = {
  free: { label: 'Free mode', hint: 'Describe the image you want to make…', reference: 'Reference images' },
  selfies: { label: 'Selfies', hint: 'Describe the light, location or expression…', reference: 'Your photo' },
  photoshoot: {
    label: 'Photoshoot',
    hint: 'Describe one setting for a series of photos…',
    reference: 'Subject photos',
  },
  video: { label: 'Video', hint: 'Describe the action and how the camera moves…', reference: 'First frame' },
  edit: { label: 'Edit', hint: 'What should change in the original image?', reference: 'Image to edit' },
  remix: { label: 'Remix', hint: 'Describe a new direction for this image…', reference: 'Source image' },
} as const;

export type Mode = keyof typeof modes;
export const modeIds = Object.keys(modes) as Mode[];
export const requiredPhoto = (mode: Mode) => mode !== 'free' && mode !== 'video';
export const requiredPrompt = (mode: Mode) => mode === 'free' || mode === 'edit' || mode === 'video';
export const outputKind = (mode: Mode): OutputKind => (mode === 'video' ? 'video' : 'image');
export const strengths = ['Subtle', 'Balanced', 'Bold'] as const;

export const maxUploadBytes = 10 * 1024 * 1024;
export const maxBatchBytes = 24 * 1024 * 1024;
export const maxPhotos = 4;
export const imageTypes = ['image/jpeg', 'image/webp', 'image/png'];
export const countsFor = (mode: Mode) =>
  mode === 'video' ? [1] : mode === 'photoshoot' ? [2, 3, 4] : [1, 2, 3, 4];

export const settingsSchema = z.strictObject({
  mode: z.enum(modeIds),
  provider: z.enum(providerIds),
  model: z.string().min(1).max(80),
  prompt: z.string().trim().max(4000),
  ratio: z.enum(ratios),
  resolution: z.string().min(1).max(12),
  seconds: z.number().int().min(0).max(45),
  count: z.number().int().min(1).max(4),
  strength: z.enum(strengths),
});
export type Settings = z.infer<typeof settingsSchema>;

export function findModel(settings: Settings) {
  return offersFor(settings.provider, outputKind(settings.mode)).find((model) => model.id === settings.model);
}

export function referenceLimit(model: Model, mode: Mode) {
  return ['edit', 'remix', 'video'].includes(mode) ? 1 : model.maxReferences;
}

export function problem(settings: Settings, references: number) {
  const model = findModel(settings);
  if (!model) return 'Choose a compatible model and provider.';
  if (!model.ratios.includes(settings.ratio) || !model.resolutions.includes(settings.resolution))
    return 'Choose a supported aspect ratio and resolution.';
  const durations = durationsFor(model, settings.resolution);
  if (model.kind === 'video' ? !durations.includes(settings.seconds) : settings.seconds !== 0)
    return 'Choose a supported duration.';
  if (!countsFor(settings.mode).includes(settings.count)) return 'Choose an available output count.';
  if (requiredPhoto(settings.mode) && references < 1) return 'Add a reference image to continue.';
  if (references > referenceLimit(model, settings.mode))
    return 'Remove extra reference images for this model or mode.';
  if (requiredPrompt(settings.mode) && !settings.prompt.trim()) return 'Write a prompt to continue.';
  const limit = promptCapacity(settings, model.promptLimit);
  if (settings.prompt.length > limit) return `Shorten the prompt to ${limit} characters.`;
  return null;
}

function prefer<T>(values: readonly T[], choice: T | undefined): T {
  return choice !== undefined && values.includes(choice) ? choice : values[0]!;
}

export function availableModels(provider: Provider, kind: OutputKind, rates?: Rates) {
  const all = offersFor(provider, kind);
  if (!rates) return all;
  return all
    .map((model) => ({
      ...model,
      resolutions: model.resolutions.filter(
        (resolution) =>
          unitCost(rates, { provider, model: model.id, resolution, seconds: kind === 'video' ? 1 : 0 }) > 0,
      ),
    }))
    .filter((model) => model.resolutions.length > 0);
}

export function fitSettings(
  input: Partial<Settings>,
  connected: readonly Provider[] = [],
  rates?: Rates,
): Settings {
  const mode = input.mode ?? 'free';
  const kind = outputKind(mode);
  const enabled = (id: Provider) =>
    (!rates || connected.includes(id)) && availableModels(id, kind, rates).length > 0;
  const selected = input.provider && enabled(input.provider) ? input.provider : connected.find(enabled);
  const provider = selected ?? 'wavespeed';
  const offers = availableModels(provider, kind, selected ? rates : undefined);
  const model = offers.find((item) => item.id === input.model) ?? offers[0]!;
  const resolution = prefer(model.resolutions, input.resolution);
  const portrait: Ratio = mode === 'selfies' || mode === 'photoshoot' ? '3:4' : model.ratios[0]!;
  return {
    mode,
    provider,
    model: model.id,
    resolution,
    ratio: prefer(model.ratios, input.ratio ?? portrait),
    seconds: kind === 'video' ? prefer(durationsFor(model, resolution), input.seconds || 5) : 0,
    prompt: input.prompt ?? '',
    count: prefer(countsFor(mode), input.count),
    strength: input.strength ?? 'Balanced',
  };
}

export const jobStates = ['submitting', 'running', 'ready', 'failed'] as const;
export type Job = {
  id: string;
  batch: string;
  index: number;
  settings: Settings;
  state: (typeof jobStates)[number];
  keySource: 'server' | 'tab';
  createdAt: number;
  referenceCount: number;
  error: string | null;
  favorite: boolean;
  mime: string | null;
};
export function isPending(job: Job) {
  return job.state === 'running' || job.state === 'submitting';
}
export const fileUrl = (id: string) => `/api/jobs/${id}/file`;
export type Session = {
  saas?: { signup: 'open' | 'closed'; member?: Member; rates?: Rates };
  access: 'open' | 'locked' | 'setup';
  connected: Provider[];
  password: boolean;
  moderation: boolean;
};
