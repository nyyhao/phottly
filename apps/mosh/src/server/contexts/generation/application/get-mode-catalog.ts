import { configuredMode, type ReadAvailability } from './model-availability';
import type { Actor } from '@/server/kernel/application/ports';
import { MODEL_CATALOG, type OfferedDurations } from '../domain/models/catalog';
import type { ModelKey } from '../domain/models/model-keys';
import { priceRun, type PricingPolicy } from '../domain/models/pricing';
import { IMAGE_RESOLUTIONS, VIDEO_QUALITIES, type RenderSpec } from '../domain/models/render-spec';
import { listVisibleModeDefinitions } from '../domain/modes/registry';
import { modeInputJsonSchema, type InputJsonSchema } from '../domain/modes/input-json-schema';
import type { ModeEntitlement, ModeLabels, OutputKind, ReferenceSpec } from '../domain/modes/mode-definition';
import type { StartableModeKey } from '../domain/modes/mode-keys';
import type { Surface } from '../domain/vocabulary';
import { generationErrors } from './errors';
import type { EntitlementsPort, ModeSettingsRepository } from './ports';
export type ModeCatalogLock = {
  readonly reason: 'entitlement_missing';
  readonly entitlement: ModeEntitlement;
};
export type ModeCatalogPrice = {
  readonly renderSpec: RenderSpec;
  readonly perOutputCredits: number;
};
export type ModeCatalogModel = {
  readonly key: ModelKey;
  readonly label: string;
  readonly isDefault: boolean;
  readonly planningFeeCredits: number | null;
  readonly prices: readonly ModeCatalogPrice[];
};
export type ModeCatalogEntry = {
  readonly key: StartableModeKey;
  readonly labels: ModeLabels;
  readonly outputKind: OutputKind;
  readonly surfaces: {
    readonly allowed: readonly Surface[];
    readonly default: Surface;
  };
  readonly subject: 'required' | 'optional' | 'none';
  readonly outputs: {
    readonly min: number;
    readonly max: number;
    readonly default: number;
    readonly offered?: readonly number[];
  };
  readonly teaserEligible: boolean;
  readonly locked: ModeCatalogLock | null;
  readonly regeneration: {
    readonly allowed: boolean;
    readonly reason: string | null;
  };
  readonly models: readonly ModeCatalogModel[];
  readonly input: {
    readonly schema: InputJsonSchema;
    readonly references: readonly ReferenceSpec[];
    readonly adminOnlyFields: readonly string[];
  };
};
export type ModeCatalog = readonly ModeCatalogEntry[];
export type GetModeCatalogDeps = {
  readonly entitlements: EntitlementsPort;
  readonly availability?: ReadAvailability;
  readonly modeSettings: Pick<ModeSettingsRepository, 'overrides'>;
  readonly pricingPolicy: PricingPolicy;
};
export const makeGetModeCatalog =
  (deps: GetModeCatalogDeps) =>
  async (actor: Actor): Promise<ModeCatalog> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const [granted, overrides, availability] = await Promise.all([
      deps.entitlements.entitlements(actor.userId),
      deps.modeSettings.overrides(),
      deps.availability?.(),
    ]);
    return listVisibleModeDefinitions(overrides, actor.isAdmin)
      .map((mode) => configuredMode(mode, availability))
      .filter((mode) => mode !== null)
      .map((definition) => {
        const { entitlement } = definition.access;
        const locked: ModeCatalogLock | null =
          entitlement !== null && !granted.has(entitlement)
            ? { reason: 'entitlement_missing', entitlement }
            : null;
        const free = definition.pricing.charge === 'free';
        return {
          key: definition.key,
          labels: definition.labels,
          outputKind: definition.outputKind,
          surfaces: definition.surfaces,
          subject: definition.subject,
          outputs: definition.outputs,
          teaserEligible: definition.access.teaserEligible,
          locked,
          regeneration: definition.regeneration.allowed
            ? { allowed: true, reason: null }
            : { allowed: false, reason: definition.regeneration.reason },
          models: definition.models.allowed.map((model) =>
            catalogModel(
              model,
              model === definition.models.default,
              definition.pricing.planningFee,
              free,
              deps.pricingPolicy,
            ),
          ),
          input: {
            schema: modeInputJsonSchema(definition.input, { admin: actor.isAdmin }),
            references: definition.input.references,
            adminOnlyFields: definition.input.adminOnlyFields,
          },
        };
      });
  };
function catalogModel(
  model: ModelKey,
  isDefault: boolean,
  hasPlanningFee: boolean,
  free: boolean,
  policy: PricingPolicy,
): ModeCatalogModel {
  const specs = offeredRenderSpecs(model);
  const priced = specs.map((renderSpec) => priceRun({ model, renderSpec, outputs: 1, hasPlanningFee, policy }));
  const planningFeeCredits = hasPlanningFee ? (free ? 0 : (priced[0]?.planningFeeCredits ?? 0)) : null;
  return {
    key: model,
    label: MODEL_CATALOG[model].label,
    isDefault,
    planningFeeCredits,
    prices: specs.map((renderSpec, index) => ({
      renderSpec,
      perOutputCredits: free ? 0 : priced[index]!.perOutputCredits,
    })),
  };
}
function offeredRenderSpecs(model: ModelKey): readonly RenderSpec[] {
  const entry = MODEL_CATALOG[model];
  if (entry.lifecycle === 'retired') return [];
  if (entry.kind === 'image') {
    return IMAGE_RESOLUTIONS.filter((resolution) => entry.imageCostsUsd[resolution] !== undefined).map(
      (resolution) => ({
        kind: 'image' as const,
        resolution,
      }),
    );
  }
  return VIDEO_QUALITIES.flatMap((quality) => {
    const offer = entry.videoQualities[quality];
    if (!offer) return [];
    return secondsOffered(offer.durations).map((durationSeconds) => ({
      kind: 'video' as const,
      quality,
      durationSeconds,
    }));
  });
}
function secondsOffered(durations: OfferedDurations): readonly number[] {
  if (durations.kind === 'set') return durations.seconds;
  return Array.from(
    { length: durations.maxSeconds - durations.minSeconds + 1 },
    (_, i) => durations.minSeconds + i,
  );
}
