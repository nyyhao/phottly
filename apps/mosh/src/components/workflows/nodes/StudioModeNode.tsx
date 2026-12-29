'use client';
import { useIsModelVisible, useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { STUDIO_MODE_KEYS } from '../lib/available-models';
import { useMemo, useState } from 'react';
import { type NodeProps } from '@xyflow/react';
import { Lock, User, UserFocus } from '@/components/mosh/icons';
import { planAllowsUltraReal } from '@/config/subscription-plans';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { PersonaPickerDialog, getCachedPersona } from '@/components/create/PersonaPickerDialog';
import { Alert, AlertActions, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { FieldButton } from '@/components/mosh/field-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { Segmented } from '@/components/mosh/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { MODEL_SLIDER_OPTIONS } from '@/components/studio/PowerSlider';
import type { CustomRenderModel } from '@/components/studio/studio-conversation-tab.types';
import { clampPhotoshootFrameCount } from '@/config/photoshoot-modes';
import { getImagePlatformCreditCost, type ImageRenderModel } from '@/lib/pricing/platform-economics';
import { estimateStudioNodeCredits } from '@/components/workflows/lib/executor';
import { isUltraRealStudioMode } from '@/components/workflows/lib/plan-gates';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  STUDIO_MODE_DEFAULT_FRAMES,
  type StudioWorkflowMode,
  type WorkflowNode,
} from '@/components/workflows/lib/types';
import { NodeHandle } from './NodeHandle';
import { NodeShell } from './NodeShell';
import { EDIT_FRAME_COUNT_OPTIONS, FRAME_COUNT_OPTIONS } from '@/components/studio/studio.constants';
const MODE_OPTIONS: Array<{
  value: StudioWorkflowMode;
  label: string;
  description: string;
}> = [
  { value: 'photoshoot', label: 'Photoshoot', description: 'Feed photoshoots' },
  { value: 'wall_text', label: 'Selfies', description: 'Phone selfies' },
  { value: 'newreal', label: 'UltraReal · Selfies', description: 'Front-camera selfies' },
  { value: 'custom', label: 'Free mode', description: 'Prompt node writes the scene' },
];
const LIGHTING_OPTIONS = [
  { value: 'bright', label: 'Bright' },
  { value: 'mix', label: 'Mix' },
  { value: 'dark', label: 'Dark' },
] as const;
function frameOptionsForMode(mode: StudioWorkflowMode): readonly number[] {
  return mode === 'custom' ? EDIT_FRAME_COUNT_OPTIONS : FRAME_COUNT_OPTIONS;
}
export function StudioModeNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  const setLightbox = useWorkflowStore((state) => state.setLightbox);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { isAdmin, subscriptionPlan, credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const canUseUltraReal = isAdmin || planAllowsUltraReal(subscriptionPlan);
  const openPlans = () => openCreditPaywall({ requiredCredits: 0, currentCredits: credits });
  const visible = useIsModelVisible();
  const available = useIsModeVisible();
  const modeOptions = useMemo(
    () =>
      MODE_OPTIONS.filter((option) => available(STUDIO_MODE_KEYS[option.value])).map((option) => {
        const locked = !canUseUltraReal && isUltraRealStudioMode(option.value);
        return { ...option, locked, description: locked ? 'Atelier plan · tap to see plans' : option.description };
      }),
    [canUseUltraReal, available],
  );
  const mode = data.studioGenerationMode ?? 'photoshoot';
  const ultraRealLocked = !canUseUltraReal && isUltraRealStudioMode(mode);
  const frameCount = clampPhotoshootFrameCount(data.frameCount, mode);
  const baseFrameOptions = frameOptionsForMode(mode);
  const frameOptions = baseFrameOptions.includes(frameCount)
    ? baseFrameOptions
    : [...baseFrameOptions, frameCount].sort((a, b) => a - b);
  const renderModel = (data.renderModel ?? 'nano-banana-2') as CustomRenderModel;
  const cost = estimateStudioNodeCredits({
    id,
    type: 'studioMode',
    position: { x: 0, y: 0 },
    data,
  } as WorkflowNode);
  const showsLighting = mode === 'newreal';
  const resultUrls = Array.isArray(data.resultUrls) ? data.resultUrls : [];
  const personaThumb =
    (typeof data.avatarThumbUrl === 'string' && data.avatarThumbUrl) ||
    getCachedPersona(data.avatarAssetId)?.url ||
    null;
  const personaThumbNode = personaThumb ? <img src={personaThumb} alt="" /> : <User />;
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="studioMode"
      status={data.status}
      selected={selected}
      icon={UserFocus}
      wide
    >
      <NodeHandle kind="target" handleId={HANDLE_PROMPT} side="left" top={17} label="Prompt" />

      <div className="flex flex-col gap-2.5 pt-5">
        <Select
          value={mode}
          onValueChange={(next) => {
            const nextMode = next as StudioWorkflowMode;
            if (!canUseUltraReal && isUltraRealStudioMode(nextMode)) {
              openPlans();
              return;
            }
            updateNodeData(id, {
              studioGenerationMode: nextMode,
              renderModel: visible(STUDIO_MODE_KEYS[nextMode], renderModel)
                ? renderModel
                : MODEL_SLIDER_OPTIONS.find((option) => visible(STUDIO_MODE_KEYS[nextMode], option.value))?.value,
              frameCount: STUDIO_MODE_DEFAULT_FRAMES[nextMode],
            });
          }}
        >
          <SelectTrigger aria-label="Mode" size="sm" className="nodrag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {modeOptions.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                description={option.description}
                leading={option.locked ? <Lock /> : undefined}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {ultraRealLocked ? (
          <Alert variant="warn" className="nodrag p-3">
            <AlertIcon />
            <AlertContent className="pt-0">
              <AlertDescription className="text-[11px] leading-snug">
                UltraReal needs the Atelier plan. This step is skipped on run.
              </AlertDescription>
              <AlertActions>
                <Button size="xs" variant="soft" onClick={openPlans}>
                  See plans
                </Button>
              </AlertActions>
            </AlertContent>
          </Alert>
        ) : null}

        <FieldButton
          caption="Avatar"
          value={data.avatarName ?? 'Pick avatar'}
          empty={!data.avatarName}
          thumb={personaThumbNode}
          chevron={false}
          size="md"
          onClick={() => setPickerOpen(true)}
          className="nodrag"
        />

        <Select
          value={renderModel}
          onValueChange={(value) => updateNodeData(id, { renderModel: value as ImageRenderModel })}
        >
          <SelectTrigger aria-label="Model" size="sm" className="nodrag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODEL_SLIDER_OPTIONS.filter((option) => visible(STUDIO_MODE_KEYS[mode], option.value)).map(
              (option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  meta={`${getImagePlatformCreditCost('1K', option.value)} cr`}
                >
                  {option.label}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>

        <div className="nodrag flex items-center justify-between gap-2">
          <span className="mosh-kicker text-[10px] text-mosh-faint">Images</span>
          <Segmented
            aria-label="Images"
            options={frameOptions.map((count) => ({ value: String(count), label: String(count) }))}
            value={String(frameCount)}
            onValueChange={(value) => updateNodeData(id, { frameCount: Number(value) })}
            size="sm"
            className="w-auto max-w-[168px]"
          />
        </div>

        {showsLighting ? (
          <div className="nodrag flex items-center justify-between gap-2">
            <span className="mosh-kicker text-[10px] text-mosh-faint">Lighting</span>
            <Segmented
              aria-label="Lighting"
              options={LIGHTING_OPTIONS}
              value={data.lighting ?? 'mix'}
              onValueChange={(value) => updateNodeData(id, { lighting: value })}
              size="sm"
              className="w-auto max-w-[168px]"
            />
          </div>
        ) : null}

        <div className="flex items-center justify-between">
          <span className="mosh-kicker text-[10px] text-mosh-faint">Total</span>
          <Badge variant="pink" size="sm">
            {cost.toLocaleString()} cr
          </Badge>
        </div>

        {resultUrls.length > 0 ? (
          <div className="nodrag grid grid-cols-3 gap-1.5">
            {resultUrls.slice(0, 6).map((url, index) => (
              <MediaTile
                key={url}
                src={url}
                alt={`Result ${index + 1}`}
                aspect="3/4"
                radius="sm"
                onOpen={() => setLightbox({ urls: resultUrls, index })}
              />
            ))}
          </div>
        ) : null}
        {resultUrls.length > 6 ? (
          <button
            type="button"
            onClick={() => setLightbox({ urls: resultUrls, index: 0 })}
            className="nodrag mosh-focus self-start rounded-[6px] text-left text-[10.5px] font-bold text-mosh-muted transition-colors hover:text-mosh-fg"
          >
            View all {resultUrls.length} frames
          </button>
        ) : null}
        {data.errorMsg ? <p className="text-[10.5px] text-mosh-danger-text">{data.errorMsg}</p> : null}
      </div>

      <PersonaPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedId={data.avatarAssetId}
        onSelect={(persona) =>
          updateNodeData(id, {
            avatarAssetId: persona.id,
            avatarName: persona.name,
            avatarThumbUrl: persona.url ?? undefined,
          })
        }
      />

      <NodeHandle kind="source" handleId={HANDLE_IMAGE} side="right" />
    </NodeShell>
  );
}
