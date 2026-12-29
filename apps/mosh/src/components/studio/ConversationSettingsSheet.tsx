import {
  SettingsPhotoshoot,
  SettingsVariations,
  SettingsSelfies,
  SettingsCustom,
  SettingsEdit,
} from './studio-conversation-tab.settings';
import { SettingsInspiration } from './studio-conversation-tab.settings.inspiration';
import { SettingsVideo } from './studio-conversation-tab.settings.video';
import type { ComposerSettings, ComposerSettingsByMode } from './composer-spec';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
type PersonaSelection = {
  label: string;
  thumb: string | null;
};
type ConversationSettingsSheetProps = {
  mode: ConversationComposerMode;
  settings: ComposerSettingsByMode;
  onSettingsChange: (mode: ConversationComposerMode, patch: Partial<ComposerSettings>) => void;
  photoshootSelection: PersonaSelection;
  selfiesSelection: PersonaSelection;
  selectedPersonaThumb: {
    url: string | null;
    name: string;
  } | null;
  cast: {
    hint: string | null;
    activeBaseUrl: string | null;
    onClearBaseRef: () => void;
  };
  photoshootFrameOptions: number[];
  selfiesFrameOptions: number[];
  socialMagicFrameOptions: number[];
  newRealFrameOptions: number[];
  customFrameOptions: number[];
  inspirationFrameOptions: number[];
  variationsFrameOptions: number[];
  editFrameOptions: number[];
  onPersonaPickerOpenChange: (open: boolean) => void;
  onSelfiesPersonaPickerOpenChange: (open: boolean) => void;
  onClearVariationsSourceFrame: () => void;
  onClearEditSourceFrame: () => void;
  onClearVideoStartingFrame: () => void;
};
export function ConversationSettingsSheet(p: ConversationSettingsSheetProps) {
  return (
    <>
      {p.mode === 'photoshoot' && (
        <SettingsPhotoshoot
          personaLabel={p.photoshootSelection.label}
          personaThumb={p.cast.activeBaseUrl ?? p.photoshootSelection.thumb}
          castHint={p.cast.hint}
          onClearBaseRef={p.cast.onClearBaseRef}
          onOpenPersonaPicker={() => p.onPersonaPickerOpenChange(true)}
          prompt={p.settings.photoshoot.prompt}
          onPromptChange={(value) => p.onSettingsChange('photoshoot', { prompt: value })}
          frameCount={p.settings.photoshoot.frameCount}
          frameOptions={p.photoshootFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('photoshoot', { frameCount: value })}
          renderModel={p.settings.photoshoot.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('photoshoot', { renderModel: value })}
        />
      )}

      {p.mode === 'wall_text' && (
        <SettingsSelfies
          personaLabel={p.selfiesSelection.label}
          personaThumb={p.cast.activeBaseUrl ?? p.selfiesSelection.thumb}
          castHint={p.cast.hint}
          onClearBaseRef={p.cast.onClearBaseRef}
          onOpenPersonaPicker={() => p.onSelfiesPersonaPickerOpenChange(true)}
          frameCount={p.settings.wall_text.frameCount}
          frameOptions={p.selfiesFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('wall_text', { frameCount: value })}
          prompt={p.settings.wall_text.prompt}
          onPromptChange={(value) => p.onSettingsChange('wall_text', { prompt: value })}
          renderModel={p.settings.photoshoot.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('photoshoot', { renderModel: value })}
        />
      )}

      {p.mode === 'variations' && (
        <SettingsVariations
          personaLabel={p.photoshootSelection.label}
          personaThumb={p.photoshootSelection.thumb}
          onOpenPersonaPicker={() => p.onPersonaPickerOpenChange(true)}
          sourceFrameUrl={p.settings.variations.sourceFrameUrl}
          onClearSourceFrame={p.onClearVariationsSourceFrame}
          frameCount={p.settings.variations.frameCount}
          frameOptions={p.variationsFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('variations', { frameCount: value })}
          renderModel={p.settings.variations.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('variations', { renderModel: value })}
        />
      )}

      {p.mode === 'edit' && (
        <SettingsEdit
          sourceFrameUrl={p.settings.edit.sourceFrameUrl}
          onClearSourceFrame={p.onClearEditSourceFrame}
          frameCount={p.settings.edit.frameCount}
          frameOptions={p.editFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('edit', { frameCount: value })}
          renderModel={p.settings.edit.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('edit', { renderModel: value })}
        />
      )}

      {p.mode === 'custom' && (
        <SettingsCustom
          personaLabel={p.selectedPersonaThumb?.name ?? 'Current avatar'}
          personaThumb={p.cast.activeBaseUrl ?? p.selectedPersonaThumb?.url ?? null}
          castHint={p.cast.hint}
          onClearBaseRef={p.cast.onClearBaseRef}
          frameCount={p.settings.custom.frameCount}
          frameOptions={p.customFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('custom', { frameCount: value })}
          renderModel={p.settings.custom.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('custom', { renderModel: value })}
        />
      )}

      {p.mode === 'inspiration' && (
        <SettingsInspiration
          personaLabel={p.selectedPersonaThumb?.name ?? 'Current avatar'}
          personaThumb={p.cast.activeBaseUrl ?? p.selectedPersonaThumb?.url ?? null}
          castHint={p.cast.hint}
          onClearBaseRef={p.cast.onClearBaseRef}
          frameCount={p.settings.inspiration.frameCount}
          frameOptions={p.inspirationFrameOptions}
          onFrameCountChange={(value) => p.onSettingsChange('inspiration', { frameCount: value })}
          renderModel={p.settings.inspiration.renderModel}
          onRenderModelChange={(value) => p.onSettingsChange('inspiration', { renderModel: value })}
          inspoUrl={p.settings.inspiration.inspoUrl}
          onInspoChange={(patch) => p.onSettingsChange('inspiration', patch)}
        />
      )}

      {p.mode === 'video' && (
        <SettingsVideo
          startingFrameUrl={p.settings.video.videoStartingFrameUrl}
          onClearStartingFrame={p.onClearVideoStartingFrame}
          model={p.settings.video.videoModel}
          onModelChange={(value) => p.onSettingsChange('video', value)}
          mode={p.settings.video.videoMode}
          onModeChange={(value) => p.onSettingsChange('video', { videoMode: value })}
          duration={p.settings.video.videoDuration}
          onDurationChange={(value) => p.onSettingsChange('video', { videoDuration: value })}
        />
      )}
    </>
  );
}
