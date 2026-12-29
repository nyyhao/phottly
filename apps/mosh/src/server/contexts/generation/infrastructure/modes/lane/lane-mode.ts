import type { Logger } from '@/server/kernel/application/ports';
import type { GenerationRunState, ModeInput } from '../../../domain/run/generation-run';
import type { RunReferences } from '../../../application/ports';
import type { StartableModeKey } from '../../../domain/modes/mode-keys';
import type { TextModels } from '../../providers/text';
export type LaneScene = {
  readonly title: string;
  readonly prompt: string;
};
export type LanePlanningContext<Input extends ModeInput> = {
  readonly run: GenerationRunState;
  readonly input: Input;
  readonly references: RunReferences;
  readonly outputs: number;
  readonly seed: string;
};
export type LaneRenderContext<Input extends ModeInput> = LanePlanningContext<Input> & {
  readonly slotIndex: number;
  readonly scene: LaneScene;
};
export type LanePlanningRequest = {
  readonly system: string;
  readonly prompt: string;
  readonly imageUrls: readonly string[];
  readonly temperature: number;
  readonly maxOutputTokens: number;
};
export type LanePlannerDeps = {
  readonly textModels: TextModels;
  readonly logger?: Logger;
};
export type LaneMode<Input extends ModeInput> = {
  readonly key: StartableModeKey;
  staticScenes?(context: LanePlanningContext<Input>): readonly LaneScene[] | null;
  customPlan?(context: LanePlanningContext<Input>, deps: LanePlannerDeps): Promise<readonly LaneScene[]>;
  planningRequest?(context: LanePlanningContext<Input>): LanePlanningRequest;
  normalizeScenes?(raw: unknown, context: LanePlanningContext<Input>): readonly LaneScene[];
  renderPrompt(context: LaneRenderContext<Input>): string;
  renderReferences(context: LaneRenderContext<Input>): readonly string[];
};
export function defineLaneMode<Input extends ModeInput>(mode: LaneMode<Input>): LaneMode<Input> {
  return mode;
}
