import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { MODEL_CATALOG } from '../domain/models/catalog';
import { isModelKey, type ModelKey } from '../domain/models/model-keys';
import { effectiveAvailability, type ModeAvailabilityOverrides } from '../domain/modes/availability';
import type { ReferenceSpec, StartableModeDefinition } from '../domain/modes/mode-definition';
import { findModeDefinition, isStartableMode } from '../domain/modes/registry';
import type { ModeInput } from '../domain/run/generation-run';
import type { Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { ReferencesPort } from './ports';
export function resolveDefinition(
  mode: string,
  isAdmin: boolean,
  overrides: ModeAvailabilityOverrides,
): StartableModeDefinition {
  const definition = findModeDefinition(mode);
  if (!definition) throw generationErrors.unknownMode(mode);
  if (!isStartableMode(definition)) throw generationErrors.modeRetired(mode);
  const availability = effectiveAvailability(definition, overrides);
  if (availability === 'disabled') throw generationErrors.modeDisabled(mode);
  if (availability === 'admin_only' && !isAdmin) throw generationErrors.modeAdminOnly(mode);
  return definition;
}
export function parseInput(definition: StartableModeDefinition, raw: unknown, isAdmin: boolean): ModeInput {
  if (!isAdmin && raw !== null && typeof raw === 'object') {
    const field = definition.input.adminOnlyFields.find((name) => Object.hasOwn(raw, name));
    if (field) throw generationErrors.adminOnlyField(field);
  }
  const result = definition.input.schema.safeParse(raw ?? {});
  if (!result.success) {
    throw generationErrors.invalidInput(
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
}
export function resolveSurface(definition: StartableModeDefinition, requested: Surface | undefined): Surface {
  const surface = requested ?? definition.surfaces.default;
  if (!definition.surfaces.allowed.includes(surface))
    throw generationErrors.surfaceNotAllowed(definition.key, surface);
  return surface;
}
export function assertSubjectRule(definition: StartableModeDefinition, subjectPersonaId: PersonaId | null): void {
  if (definition.subject === 'required' && subjectPersonaId === null) throw generationErrors.subjectRequired();
  if (definition.subject === 'none' && subjectPersonaId !== null) throw generationErrors.subjectNotAllowed();
}
export function resolveOutputs(definition: StartableModeDefinition, requested: number | undefined): number {
  const outputs = requested ?? definition.outputs.default;
  const { min, max } = definition.outputs;
  if (!Number.isInteger(outputs) || outputs < min || outputs > max)
    throw generationErrors.outputsOutOfRange(outputs, min, max);
  return outputs;
}
export function resolveModel(
  definition: StartableModeDefinition,
  requested: string | undefined,
  input: ModeInput,
): ModelKey {
  const model = requested ?? definition.models.default;
  if (!isModelKey(model) || !definition.models.allowed.includes(model))
    throw generationErrors.modelNotAllowed(model);
  const fit = definition.rendering.modelFit?.(input);
  const entry = MODEL_CATALOG[model];
  if (fit && entry.lifecycle === 'active') {
    if (!entry.aspectRatios.includes(fit.aspectRatio))
      throw generationErrors.modelDoesNotFit(model, 'aspect_ratio');
    if (fit.referenceImages > entry.maxReferenceImages)
      throw generationErrors.modelDoesNotFit(model, 'reference_images');
  }
  return model;
}
export async function resolveReferences(
  references: ReferencesPort,
  ownerId: UserId,
  definition: StartableModeDefinition,
  input: ModeInput,
  subjectPersonaId: PersonaId | null,
): Promise<readonly AssetId[]> {
  const specs = definition.input.references.map((spec) => ({ spec, ids: idsOf(input[spec.field]) }));
  const personaIds = [
    ...(subjectPersonaId === null ? [] : [subjectPersonaId]),
    ...specs.filter(({ spec }) => spec.kind === 'persona').flatMap(({ ids }) => ids as PersonaId[]),
  ];
  const assetIds = specs.filter(({ spec }) => spec.kind === 'asset').flatMap(({ ids }) => ids as AssetId[]);
  const [personas, assets] = await Promise.all([
    personaIds.length > 0 ? references.findPersonas(ownerId, personaIds) : new Set<PersonaId>(),
    assetIds.length > 0 ? references.findAssets(ownerId, assetIds) : [],
  ]);
  if (subjectPersonaId !== null && !personas.has(subjectPersonaId))
    throw generationErrors.referenceNotFound('subjectPersonaId');
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
  for (const { spec, ids } of specs) {
    for (const id of ids) assertReference(spec, id, { personas, assetsById, subjectPersonaId });
  }
  return assetIds;
}
function assertReference(
  spec: ReferenceSpec,
  id: string,
  found: {
    personas: ReadonlySet<PersonaId>;
    assetsById: ReadonlyMap<
      AssetId,
      {
        mediaType: string;
        purpose: string;
      }
    >;
    subjectPersonaId: PersonaId | null;
  },
): void {
  switch (spec.kind) {
    case 'persona':
      if (id === found.subjectPersonaId) throw generationErrors.referenceIsSubject(spec.field);
      if (!found.personas.has(id as PersonaId)) throw generationErrors.referenceNotFound(spec.field);
      return;
    case 'asset': {
      const asset = found.assetsById.get(id as AssetId);
      if (!asset) throw generationErrors.referenceNotFound(spec.field);
      const purposeAllowed =
        spec.purposes === undefined || (spec.purposes as readonly string[]).includes(asset.purpose);
      if (asset.mediaType !== spec.mediaType || !purposeAllowed)
        throw generationErrors.referenceNotUsable(spec.field);
      return;
    }
  }
}
function idsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((entry): entry is string => typeof entry === 'string');
  return [];
}
export function moderatedTexts(definition: StartableModeDefinition, input: ModeInput): string[] {
  return definition.moderation.textFields
    .map((field) => input[field])
    .filter((value): value is string => typeof value === 'string' && value.length > 0);
}
