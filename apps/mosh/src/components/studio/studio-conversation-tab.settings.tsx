'use client';
import { ImagePlus, MapPin, Shuffle, User } from '@/components/mosh/icons';
import {
  RiotFrameBlock,
  RiotSection,
  useSettingsLayout,
} from '@/components/riot-studio/settings/RiotSettingsParts';
import { Textarea } from '@/components/mosh/textarea';
import { getBrowserMediaUrl } from './studio.utils';
import type { CustomRenderModel } from './studio-conversation-tab.types';
import { OutputSettingsCard, PickerCard } from './studio-conversation-tab.settings.shared';
type CastProps = {
  personaLabel: string;
  personaThumb: string | null;
  castHint?: string | null;
  onClearBaseRef?: () => void;
  onOpenPersonaPicker?: () => void;
};
function CastSection(props: CastProps) {
  const card = (
    <PickerCard
      label={props.personaLabel}
      hint={props.castHint}
      onClearHint={props.onClearBaseRef}
      thumbUrl={props.personaThumb}
      icon={<User className="h-4 w-4" />}
      onClick={props.onOpenPersonaPicker}
    />
  );
  if (useSettingsLayout() === 'chips') return card;
  return <RiotSection title="Cast">{card}</RiotSection>;
}
function SceneSection(props: { value: string; onChange: (value: string) => void }) {
  return (
    <RiotSection
      title="Scene"
      summary={props.value.trim() ? 'Custom' : 'Automatic'}
      icon={<MapPin className="h-3.5 w-3.5" />}
    >
      <Textarea
        size="sm"
        aria-label="Scene description"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        minRows={3}
        maxRows={8}
        maxLength={2000}
        placeholder="Describe the location, light and mood, or leave this blank."
      />
    </RiotSection>
  );
}
type OutputProps = {
  frameCount: number;
  frameOptions: number[];
  onFrameCountChange: (count: number) => void;
  renderModel: CustomRenderModel;
  onRenderModelChange: (value: CustomRenderModel) => void;
};
export function SettingsPhotoshoot(
  props: CastProps &
    OutputProps & {
      onOpenPersonaPicker: () => void;
      prompt: string;
      onPromptChange: (value: string) => void;
    },
) {
  return (
    <>
      <CastSection {...props} />
      <SceneSection value={props.prompt} onChange={props.onPromptChange} />
      <OutputSettingsCard costMode="photoshoot" {...props} />
    </>
  );
}
export function SettingsVariations(
  props: CastProps &
    OutputProps & {
      onOpenPersonaPicker: () => void;
      sourceFrameUrl: string | null;
      onClearSourceFrame: () => void;
    },
) {
  const browserSourceFrame = props.sourceFrameUrl ? getBrowserMediaUrl(props.sourceFrameUrl) : null;
  return (
    <>
      <CastSection {...props} />
      <RiotSection
        title="Source frame"
        summary={browserSourceFrame ? 'From a shot' : 'Her avatar'}
        thumb={browserSourceFrame}
        icon={<Shuffle className="h-3.5 w-3.5" />}
        size="narrow"
      >
        <RiotFrameBlock
          url={browserSourceFrame}
          alt="Source frame"
          onClear={props.onClearSourceFrame}
          clearLabel="Clear source frame"
          emptyTitle="Remixing the avatar"
          emptyCopy="Pick Remix on any photo in the thread."
          emptyIcon={<Shuffle className="h-5 w-5" />}
        />
      </RiotSection>
      <OutputSettingsCard costMode="social_magic" {...props} />
    </>
  );
}
export function SettingsEdit(
  props: OutputProps & {
    sourceFrameUrl: string | null;
    onClearSourceFrame: () => void;
  },
) {
  const browserSourceFrame = props.sourceFrameUrl ? getBrowserMediaUrl(props.sourceFrameUrl) : null;
  return (
    <>
      <RiotSection
        title="Photo to edit"
        summary={browserSourceFrame ? 'Photo picked' : 'Pick a photo'}
        thumb={browserSourceFrame}
        icon={<ImagePlus className="h-3.5 w-3.5" />}
        tone={browserSourceFrame ? 'set' : 'empty'}
        size="narrow"
      >
        <RiotFrameBlock
          url={browserSourceFrame}
          alt="Photo to edit"
          onClear={props.onClearSourceFrame}
          clearLabel="Clear photo to edit"
          note="Only what you describe changes."
          emptyTitle="No photo yet"
          emptyCopy="Pick Edit on any photo in the thread."
          emptyIcon={<ImagePlus className="h-5 w-5" />}
        />
      </RiotSection>
      <OutputSettingsCard costMode="edit" {...props} />
    </>
  );
}
export function SettingsSelfies(
  props: CastProps &
    OutputProps & {
      onOpenPersonaPicker: () => void;
      prompt: string;
      onPromptChange: (value: string) => void;
    },
) {
  return (
    <>
      <CastSection {...props} />
      <SceneSection value={props.prompt} onChange={props.onPromptChange} />
      <OutputSettingsCard costMode="wall_text" {...props} />
    </>
  );
}
export function SettingsCustom(props: CastProps & OutputProps) {
  return (
    <>
      <CastSection {...props} onOpenPersonaPicker={undefined} />
      <OutputSettingsCard costMode="custom" {...props} />
    </>
  );
}
