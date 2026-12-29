import type { z } from 'zod';
import type { ModelKey } from '../models/model-keys';
import type { ModeInput } from '../run/generation-run';
import type { RenderSpec } from '../models/render-spec';
import type { PlanningShortfall, Surface } from '../vocabulary';
import type { RetiredModeKey, StartableModeKey } from './mode-keys';
export type OutputKind = 'image' | 'video' | 'json';
export type ModeLifecycle = 'active' | 'admin_only' | 'retired';
export type ModeEntitlement = 'ultrareal_modes' | 'video' | 'image_to_json';
export type AccountGuard = 'ai_consent' | 'age';
export type ReferenceAssetPurpose = 'face' | 'reference' | 'product' | 'inspiration' | 'workflow_input' | 'output';
export type ReferenceSpec<Field extends string = string> =
  | {
      readonly field: Field;
      readonly kind: 'asset';
      readonly mediaType: OutputKind;
      readonly purposes?: readonly ReferenceAssetPurpose[];
    }
  | {
      readonly field: Field;
      readonly kind: 'persona';
    };
export type ModeLabels = {
  readonly product: string;
  readonly short: string;
};
export const LEGACY_INPUT_VERSION = 0;
export type StartableModeDefinition<Input extends ModeInput = ModeInput> = {
  readonly key: StartableModeKey;
  readonly version: number;
  readonly lifecycle: 'active' | 'admin_only';
  readonly labels: ModeLabels;
  readonly outputKind: OutputKind;
  readonly surfaces: {
    readonly allowed: readonly Surface[];
    readonly default: Surface;
  };
  readonly subject: 'required' | 'optional' | 'none';
  readonly input: {
    readonly schema: z.ZodType<Input>;
    readonly references: readonly ReferenceSpec[];
    readonly adminOnlyFields: readonly string[];
  };
  readonly outputs: {
    readonly min: number;
    readonly max: number;
    readonly default: number;
    readonly offered?: readonly number[];
  };
  readonly models: {
    readonly allowed: readonly ModelKey[];
    readonly default: ModelKey;
  };
  readonly access: {
    readonly entitlement: ModeEntitlement | null;
    readonly teaserEligible: boolean;
    readonly accountGuards: readonly AccountGuard[];
  };
  readonly moderation: {
    readonly textFields: readonly string[];
    readonly images: 'all_references' | 'none';
    readonly outputs: boolean;
  };
  readonly pricing: {
    readonly charge: 'priced' | 'free';
    readonly planningFee: boolean;
    renderSpec(input: Input): RenderSpec;
  };
  readonly planning: {
    readonly kind: 'none' | 'static' | 'llm';
    readonly shortfall: PlanningShortfall;
  };
  readonly rendering: {
    readonly anchorFirst: boolean;
    readonly identityAngles: 'always' | 'never' | 'verbatim_lane_only';
    modelFit?(input: Input): ModelFit;
  };
  readonly regeneration:
    | {
        readonly allowed: true;
      }
    | {
        readonly allowed: false;
        readonly reason: string;
      };
};
export type ModelFit = {
  readonly aspectRatio: string;
  readonly referenceImages: number;
};
export type RetiredModeDefinition = {
  readonly key: RetiredModeKey;
  readonly lifecycle: 'retired';
  readonly labels: ModeLabels;
  readonly outputKind: OutputKind;
  readonly surfaces: {
    readonly allowed: readonly Surface[];
    readonly default: Surface;
  };
};
export type ModeDefinition = StartableModeDefinition | RetiredModeDefinition;
type InputField<Input extends ModeInput> = keyof Input & string;
type CheckedModeDefinition<Input extends ModeInput> = Omit<
  StartableModeDefinition<Input>,
  'input' | 'moderation'
> & {
  readonly input: Omit<StartableModeDefinition<Input>['input'], 'references' | 'adminOnlyFields'> & {
    readonly references: readonly ReferenceSpec<InputField<Input>>[];
    readonly adminOnlyFields: readonly InputField<Input>[];
  };
  readonly moderation: Omit<StartableModeDefinition<Input>['moderation'], 'textFields'> & {
    readonly textFields: readonly InputField<Input>[];
  };
};
export function defineMode<Input extends ModeInput>(
  definition: CheckedModeDefinition<Input>,
): StartableModeDefinition<Input> {
  return definition;
}
