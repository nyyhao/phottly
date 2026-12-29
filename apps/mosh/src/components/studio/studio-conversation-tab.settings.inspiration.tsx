'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { uploadAssetResponse } from '@/contracts/media';
import { apiClient, paths } from '@/features/api';
import { useRef, useState } from 'react';
import { ImagePlus, User } from '@/components/mosh/icons';
import {
  RiotFrameBlock,
  RiotSection,
  useSettingsLayout,
} from '@/components/riot-studio/settings/RiotSettingsParts';
import { getBrowserMediaUrl } from './studio.utils';
import { MODEL_SLIDER_OPTIONS } from './PowerSlider';
import type { CustomRenderModel } from './studio-conversation-tab.types';
import { OutputSettingsCard, PickerCard } from './studio-conversation-tab.settings.shared';
const INSPIRATION_MODEL_OPTIONS = MODEL_SLIDER_OPTIONS.filter(
  (option) =>
    option.value === 'nano-banana-2' ||
    option.value === 'nano-banana-pro' ||
    option.value === 'seedream-5-pro' ||
    option.value === 'gpt-image-2-5-flare' ||
    option.value === 'gpt-image-2-5-sunburst',
);
export function SettingsInspiration(props: {
  personaLabel: string;
  personaThumb: string | null;
  castHint?: string | null;
  onClearBaseRef?: () => void;
  frameCount: number;
  frameOptions: number[];
  onFrameCountChange: (count: number) => void;
  renderModel: CustomRenderModel;
  onRenderModelChange: (value: CustomRenderModel) => void;
  inspoUrl: string | null;
  onInspoChange: (patch: { inspoAssetId: string | null; inspoUrl: string | null }) => void;
}) {
  const { ensureConsent } = useAiConsent();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const handleFile = async (file: File) => {
    if (!(await ensureConsent())) return;
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', 'inspiration');
      if (file.name) formData.append('name', file.name.slice(0, 140));
      const asset = await apiClient.request({
        method: 'POST',
        path: paths.assets(),
        formData,
        response: uploadAssetResponse,
      });
      props.onInspoChange({
        inspoAssetId: asset.id,
        inspoUrl: paths.assetContent(asset.id, 'original'),
      });
    } catch {
      setUploadError('Upload failed.');
    } finally {
      setUploading(false);
    }
  };
  const browserInspoUrl = props.inspoUrl ? getBrowserMediaUrl(props.inspoUrl) : null;
  const chips = useSettingsLayout() === 'chips';
  const castCard = (
    <PickerCard
      label={props.personaLabel}
      hint={props.castHint}
      onClearHint={props.onClearBaseRef}
      thumbUrl={props.personaThumb}
      icon={<User className="h-4 w-4" />}
    />
  );
  return (
    <>
      {chips ? castCard : <RiotSection title="Cast">{castCard}</RiotSection>}

      <RiotSection
        title="Inspo photo"
        summary={browserInspoUrl ? 'Inspo added' : 'Add inspo photo'}
        thumb={browserInspoUrl}
        icon={<ImagePlus className="h-3.5 w-3.5" />}
        tone={browserInspoUrl ? 'set' : 'empty'}
        size="narrow"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void handleFile(file);
          }}
        />
        <RiotFrameBlock
          url={browserInspoUrl}
          alt="Inspo photo"
          onClear={() => props.onInspoChange({ inspoAssetId: null, inspoUrl: null })}
          clearLabel="Clear inspo photo"
          note="Scene, outfit and mood come from here."
          emptyTitle="Add an inspo photo"
          emptyCopy="A Pinterest save, a screenshot, someone else's post. You get it back with your avatar in it."
          emptyIcon={<ImagePlus className="h-5 w-5" />}
          onPick={() => fileInputRef.current?.click()}
          pickLabel="Upload"
          busy={uploading}
        />
        {uploadError && (
          <p
            role="alert"
            className="mt-2 rounded-[12px] bg-mosh-danger-soft px-3 py-2 text-[12px] font-semibold text-mosh-danger-text"
          >
            {uploadError}
          </p>
        )}
      </RiotSection>

      <OutputSettingsCard
        costMode="inspiration"
        renderModel={props.renderModel}
        onRenderModelChange={props.onRenderModelChange}
        frameCount={props.frameCount}
        frameOptions={props.frameOptions}
        onFrameCountChange={props.onFrameCountChange}
        modelOptions={INSPIRATION_MODEL_OPTIONS}
      />
    </>
  );
}
