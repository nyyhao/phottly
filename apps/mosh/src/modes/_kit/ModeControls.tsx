'use client';
import { Sun } from '@/components/mosh/icons';
import { ComposerChip, RiotChoiceList, RiotSegmented } from '@/components/riot-studio/settings/RiotSettingsParts';
import type { CustomRenderModel } from '@/components/studio/studio-conversation-tab.types';
import { MODEL_SLIDER_OPTIONS, type PowerSliderOption } from '@/components/studio/PowerSlider';
export const MULTI_REFERENCE_MODELS = MODEL_SLIDER_OPTIONS.filter(
  (option) =>
    option.value === 'nano-banana-2' ||
    option.value === 'nano-banana-pro' ||
    option.value === 'seedream-5-pro' ||
    option.value === 'gpt-image-2-5-flare' ||
    option.value === 'gpt-image-2-5-sunburst',
);
export function ModelChip<T extends string>({
  options,
  value,
  onChange,
  title = 'Model',
}: {
  options: ReadonlyArray<PowerSliderOption<T>>;
  value: T;
  onChange: (value: T) => void;
  title?: string;
}) {
  const active = options.find((option) => option.value === value);
  return (
    <ComposerChip title={title} summary={active?.label ?? title} meta={active?.sub}>
      <RiotChoiceList ariaLabel={title} options={options} value={value} onChange={onChange} />
    </ComposerChip>
  );
}
export function RenderModelChip(props: {
  options: ReadonlyArray<PowerSliderOption<CustomRenderModel>>;
  value: CustomRenderModel;
  onChange: (value: CustomRenderModel) => void;
}) {
  return <ModelChip {...props} />;
}
export function ShapeChip({
  ratios,
  value,
  onChange,
}: {
  ratios: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ComposerChip title="Shape" summary={value}>
      <RiotChoiceList
        ariaLabel="Shape"
        options={ratios.map((ratio) => ({ value: ratio, label: ratio }))}
        value={value}
        onChange={onChange}
      />
    </ComposerChip>
  );
}
export type Lighting = 'bright' | 'mix' | 'dark';
const LIGHTING_OPTIONS: ReadonlyArray<{
  value: Lighting;
  label: string;
  sub: string;
}> = [
  { value: 'bright', label: 'Bright', sub: 'daylight' },
  { value: 'mix', label: 'Mix', sub: 'either' },
  { value: 'dark', label: 'Dark', sub: 'night / lamp' },
];
export function LightingChip({ value, onChange }: { value: Lighting; onChange: (value: Lighting) => void }) {
  const active = LIGHTING_OPTIONS.find((option) => option.value === value);
  return (
    <ComposerChip title="Light" summary={active?.label ?? 'Light'} icon={<Sun />} size="narrow">
      <RiotSegmented ariaLabel="Lighting" value={value} onChange={onChange} options={LIGHTING_OPTIONS} />
    </ComposerChip>
  );
}
