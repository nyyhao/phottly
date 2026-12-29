import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { StartableModeDefinition } from '../domain/modes/mode-definition';
import type { GenerationRunState } from '../domain/run/generation-run';
import type { IdentityReferences, MediaPort, PersonasPort, RunReferences, SignedIdentity } from './ports';
export type ReferenceSigningDeps = {
  readonly media: MediaPort;
  readonly personas: PersonasPort;
};
export async function signRunReferences(
  deps: ReferenceSigningDeps,
  run: GenerationRunState,
  definition: StartableModeDefinition,
  anchorAssetId: AssetId | null,
): Promise<RunReferences> {
  const withAngles =
    definition.rendering.identityAngles === 'always' ||
    (definition.rendering.identityAngles === 'verbatim_lane_only' && run.input.identityAngles === 'verbatim');
  const personaFields = definition.input.references.filter((spec) => spec.kind === 'persona');
  const assetFields = definition.input.references.filter((spec) => spec.kind === 'asset');
  const subject =
    run.subjectPersonaId === null
      ? null
      : await identityOf(deps, run.ownerId, run.subjectPersonaId, 'subjectPersonaId');
  const personas = await Promise.all(
    personaFields.flatMap((spec) =>
      idsOf(run.input[spec.field]).map(async (id) => ({
        field: spec.field,
        identity: await identityOf(deps, run.ownerId, id as PersonaId, spec.field),
      })),
    ),
  );
  const assetIds = new Set<AssetId>();
  const addIdentity = (identity: IdentityReferences) => {
    assetIds.add(identity.anchorAssetId);
    if (withAngles) identity.angleAssetIds.forEach((id) => assetIds.add(id));
  };
  if (subject) addIdentity(subject);
  personas.forEach(({ identity }) => addIdentity(identity));
  assetFields.forEach((spec) => idsOf(run.input[spec.field]).forEach((id) => assetIds.add(id as AssetId)));
  if (anchorAssetId) assetIds.add(anchorAssetId);
  const signed =
    assetIds.size > 0 ? await deps.media.signForProvider(run.ownerId, [...assetIds]) : new Map<AssetId, string>();
  const url = (id: AssetId): string => {
    const value = signed.get(id);
    if (!value) throw referenceUnavailable(`asset ${id}`);
    return value;
  };
  const sign = (identity: IdentityReferences): SignedIdentity => ({
    anchorUrl: url(identity.anchorAssetId),
    angleUrls: withAngles ? identity.angleAssetIds.map(url) : [],
  });
  return {
    subject: subject ? sign(subject) : null,
    personas: Object.fromEntries(personas.map(({ field, identity }) => [field, sign(identity)])),
    assets: Object.fromEntries(
      assetFields.map((spec) => [spec.field, idsOf(run.input[spec.field]).map((id) => url(id as AssetId))]),
    ),
    anchorUrl: anchorAssetId ? url(anchorAssetId) : null,
  };
}
async function identityOf(
  deps: ReferenceSigningDeps,
  ownerId: UserId,
  personaId: PersonaId,
  field: string,
): Promise<IdentityReferences> {
  const identity = await deps.personas.identityReferences(ownerId, personaId);
  if (!identity) throw referenceUnavailable(field);
  return identity;
}
function referenceUnavailable(what: string): AppError {
  return new AppError(
    'invalid',
    'generation.reference_unavailable',
    'A photo this run needs is no longer available.',
    {
      details: { reference: what },
    },
  );
}
function idsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((entry): entry is string => typeof entry === 'string');
  return [];
}
