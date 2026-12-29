'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { photoshootModeDefinition } from '@/config/photoshoot-modes';
import type { PersonaPhotoshootGenerationMode } from '@/config/photoshoot-modes';
import {
  getPersonaPhotoshootPlatformCreditCost,
  getNanoBanana2PlatformCreditCost,
} from '@/lib/pricing/platform-economics';
import type { ImageResolution } from '@/server/contexts/generation/domain/models/render-spec';
import { Cpu } from '@/components/mosh/icons';
import {
  ComposerChip,
  RiotCastCard,
  RiotChoiceList,
  RiotSection,
  RiotStepper,
  RiotUpsell,
  useSettingsLayout,
} from '@/components/riot-studio/settings/RiotSettingsParts';
import { MODEL_SLIDER_OPTIONS, PowerSlider } from './PowerSlider';
import type { CustomRenderModel } from './studio-conversation-tab.types';
const LOCKED_IMAGE_RESOLUTION: ImageResolution = '1K';
export function PickerCard(props: {
  label: string;
  hint?: string | null;
  thumbUrl?: string | null;
  icon: React.ReactNode;
  onClick?: () => void;
  onClearHint?: () => void;
}) {
  return <RiotCastCard {...props} />;
}
type OutputCostMode = PersonaPhotoshootGenerationMode;
export function OutputSettingsCard(props: {
  costMode: OutputCostMode;
  renderModel: CustomRenderModel;
  onRenderModelChange: (value: CustomRenderModel) => void;
  frameCount: number;
  frameOptions: number[];
  onFrameCountChange: (count: number) => void;
  modelOptions?: typeof MODEL_SLIDER_OPTIONS;
}) {
  const perFrame = getNanoBanana2PlatformCreditCost(LOCKED_IMAGE_RESOLUTION, props.renderModel);
  const total = getPersonaPhotoshootPlatformCreditCost({
    resolution: LOCKED_IMAGE_RESOLUTION,
    frameCount: props.frameCount,
    generationMode: props.costMode,
    model: props.renderModel,
  });
  const visible = useIsModelVisible();
  const mode = photoshootModeDefinition(props.costMode)!.key;
  const modelOptions = (props.modelOptions ?? MODEL_SLIDER_OPTIONS)
    .filter((option) => visible(mode, option.value))
    .map((option) => ({
      ...option,
      sub: `${getNanoBanana2PlatformCreditCost(LOCKED_IMAGE_RESOLUTION, option.value).toLocaleString()} cr`,
    }));
  const canUpsell =
    props.renderModel !== 'nano-banana-pro' &&
    props.renderModel !== 'seedream-5-pro' &&
    modelOptions.some((o) => o.value === 'nano-banana-pro');
  const layout = useSettingsLayout();
  const countOptions = props.frameOptions.map((count) => ({ value: String(count), label: String(count) }));
  const activeModel = modelOptions.find((option) => option.value === props.renderModel);
  if (layout === 'chips') {
    return (
      <>
        <ComposerChip
          title="Model"
          summary={activeModel?.label ?? 'Model'}
          meta={activeModel?.sub}
          icon={<Cpu className="h-4 w-4" />}
          size="narrow"
        >
          {canUpsell ? (
            <RiotUpsell
              text="Max realism: NB Pro."
              cta="Switch"
              onClick={() => props.onRenderModelChange('nano-banana-pro')}
            />
          ) : null}
          <RiotChoiceList
            ariaLabel="Model"
            options={modelOptions}
            value={props.renderModel}
            onChange={props.onRenderModelChange}
          />
        </ComposerChip>
        <RiotStepper
          ariaLabel="Images"
          options={countOptions}
          value={String(props.frameCount)}
          onChange={(value) => props.onFrameCountChange(Number(value))}
          format={(label) => `${label} ${label === '1' ? 'photo' : 'photos'}`}
        />
      </>
    );
  }
  return (
    <RiotSection
      title="Output"
      hint={`${perFrame.toLocaleString()} cr / image · ${total.toLocaleString()} cr total`}
    >
      {canUpsell ? (
        <RiotUpsell
          text="Max realism: NB Pro."
          cta="Switch"
          onClick={() => props.onRenderModelChange('nano-banana-pro')}
        />
      ) : null}
      <div className="flex flex-col gap-4">
        <PowerSlider
          label="Model"
          options={modelOptions}
          value={props.renderModel}
          onChange={props.onRenderModelChange}
        />
        <PowerSlider
          label="Images"
          options={countOptions}
          value={String(props.frameCount)}
          onChange={(value) => props.onFrameCountChange(Number(value))}
        />
      </div>
    </RiotSection>
  );
}
