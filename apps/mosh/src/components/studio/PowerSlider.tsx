'use client';
import { RiotSegmented } from '@/components/riot-studio/settings/RiotSettingsParts';
import type { CustomRenderModel } from './studio-conversation-tab.types';
export type PowerSliderOption<T extends string> = {
  value: T;
  label: string;
  sublabel?: string;
  sub?: string;
};
export function PowerSlider<T extends string>(props: {
  label: string;
  options: ReadonlyArray<PowerSliderOption<T>>;
  value: T;
  onChange: (value: T) => void;
  hint?: string | null;
  variant?: 'card' | 'bare';
}) {
  const { label, options, value, onChange, hint } = props;
  return (
    <RiotSegmented
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      hint={hint ?? undefined}
      dense={options.every((o) => !o.sub)}
    />
  );
}
export const MODEL_SLIDER_OPTIONS: ReadonlyArray<PowerSliderOption<CustomRenderModel>> = [
  { value: 'nano-banana-3', label: 'NB3' },
  { value: 'gpt-image-2-6-flare', label: 'GPT 2.6 Flare' },
  { value: 'gpt-image-2-6-sunburst', label: 'GPT 2.6 Sunburst' },
  { value: 'gpt-image-2', label: 'GPT v2' },
  { value: 'gpt-image-2-5-flare', label: 'GPT 2.5 Flare' },
  { value: 'gpt-image-2-5-sunburst', label: 'GPT 2.5 Sunburst' },
  { value: 'nano-banana-2-lite', label: 'NB2 Lite' },
  { value: 'nano-banana-2', label: 'NB2' },
  { value: 'nano-banana-pro', label: 'NB Pro' },
  { value: 'seedream-5-pro', label: 'Seedream 5' },
];
