import { AppError } from '@/server/kernel/domain/errors';
import type { TextModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import { runJsonStage } from '@/server/contexts/generation/infrastructure/modes/lane/json-stage';
import type { LaneScene } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
const STAGE1_TEMPERATURE = 0.2;
const STAGE2_TEMPERATURE = 0.4;
const SPEC_KEYS = [
  'camera',
  'framing',
  'environment',
  'lighting',
  'color_and_grade',
  'outfit',
  'pose',
  'props',
  'realism_notes',
] as const;
const REQUIRED_SPEC_KEYS = ['camera', 'environment', 'lighting', 'outfit', 'pose'] as const;
const SUBJECT_NEUTRALITY_RULES = [
  'SUBJECT NEUTRALITY - ABSOLUTE RULES:',
  'Refer to the person only as "the subject". Never she/he, never woman/man/girl/guy.',
  'FORBIDDEN everywhere in the JSON: face, facial features, ethnicity, age, body type, figure, weight, height, skin tone, skin texture, hair color, hair length, hair texture, and any beauty or physique adjective (slim, curvy, toned, petite, tall, fit, slender, and the like).',
  'Hairstyle ARRANGEMENT is allowed when clearly visible (e.g. "hair tied in a low bun", "hair loose over shoulders") - color, length and texture are not.',
  'Describe the outfit exactly as worn in the photo, garment by garment (type, color, fabric, details), but describe fit as "fitted naturally to the subject\'s physique", using neutral language.',
].join('\n');
function buildStage1Prompt(): string {
  return [
    'You are a forensic photo analyst. Reverse-engineer the attached photograph into a JSON recreation spec.',
    '',
    'Return STRICT JSON, one object, exactly these string-valued keys:',
    `{${SPEC_KEYS.map((key) => `"${key}":"..."`).join(',')}}`,
    '',
    'Be exhaustive and concrete in every field - lens feel, light direction and color temperature, named objects, surface materials, weather, film/phone grade, visible imperfections. Someone who has never seen the photo must be able to re-shoot it from your JSON alone.',
    '"pose" describes the subject\'s base pose objectively (stance, weight distribution, arm and hand placement, head direction).',
    '"framing" covers crop, subject placement in frame, and camera height/angle.',
    '',
    SUBJECT_NEUTRALITY_RULES,
    '',
    'No markdown fences, no commentary. JSON only.',
  ].join('\n');
}
function buildStage2Prompt(baseJson: string, variantCount: number): string {
  return [
    'You are a scene writer producing near-identical variants of one photograph spec.',
    '',
    'Here is the base spec:',
    baseJson,
    '',
    `Return STRICT JSON: {"variants":[...]} with exactly ${variantCount} variant objects, each with the same keys as the base.`,
    '',
    'Each variant may change ONLY:',
    '- "camera" / "framing": micro-shifts. A few degrees of angle, slightly tighter or wider crop, small camera-height change.',
    '- "pose": micro-shifts. Head tilt, hand position, weight shift. The base pose must stay recognizable.',
    '',
    'Every other field must be copied from the base VERBATIM, character for character: environment, lighting, color_and_grade, outfit, props, realism_notes. Expression is part of the frozen look - do not introduce expression changes in any field.',
    'The changes must be subtle: all variants must read as consecutive frames of the same shot, seconds apart, not as different shots.',
    'Each variant must differ from the base and from every other variant in at least one concrete camera or pose detail.',
    '',
    SUBJECT_NEUTRALITY_RULES,
    '',
    'No markdown fences, no commentary. JSON only.',
  ].join('\n');
}
type InspirationSpec = Record<string, unknown>;
function extractObject(json: unknown): InspirationSpec {
  return json !== null && typeof json === 'object' ? { ...(json as Record<string, unknown>) } : {};
}
function assertSpecUsable(spec: InspirationSpec, stageName: string): void {
  for (const key of REQUIRED_SPEC_KEYS) {
    const value = spec[key];
    if (typeof value !== 'string' || !value.trim()) {
      throw new AppError(
        'invalid',
        'generation.inspiration_spec_unusable',
        `Inspiration ${stageName} returned a spec with no usable "${key}".`,
        {
          details: { stage: stageName, key },
        },
      );
    }
  }
}
function stripSafetyKey(spec: InspirationSpec): InspirationSpec {
  const { safety: _safety, ...rest } = spec;
  return rest;
}
export async function runInspirationPipeline(
  gemini: TextModel,
  imageUrl: string,
  outputs: number,
): Promise<readonly LaneScene[]> {
  const rawBaseSpec = await runJsonStage(gemini, {
    prompt: buildStage1Prompt(),
    imageUrls: [imageUrl],
    temperature: STAGE1_TEMPERATURE,
    name: 'inspiration.vision',
    parse: extractObject,
  });
  const baseSpec = stripSafetyKey(rawBaseSpec);
  assertSpecUsable(baseSpec, 'vision stage');
  const baseJson = JSON.stringify(baseSpec);
  const scenes: LaneScene[] = [{ title: 'Inspiration 1', prompt: baseJson }];
  const variantCount = outputs - 1;
  if (variantCount <= 0) return scenes;
  const variants = await runJsonStage(gemini, {
    prompt: buildStage2Prompt(baseJson, variantCount),
    temperature: STAGE2_TEMPERATURE,
    name: 'inspiration.writer',
    parse: (json) => {
      const raw = extractObject(json).variants;
      return Array.isArray(raw)
        ? raw.filter((variant): variant is InspirationSpec => Boolean(variant) && typeof variant === 'object')
        : [];
    },
  });
  for (const variant of variants.slice(0, variantCount)) {
    assertSpecUsable(variant, 'scene writer');
    scenes.push({ title: `Inspiration ${scenes.length + 1}`, prompt: JSON.stringify(variant) });
  }
  while (scenes.length < outputs) {
    scenes.push({ title: `Inspiration ${scenes.length + 1}`, prompt: baseJson });
  }
  return scenes;
}
