'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { type NodeProps } from '@xyflow/react';
import { Film } from '@/components/mosh/icons';
import { NumberStepper } from '@/components/mosh/number-stepper';
import { Segmented } from '@/components/mosh/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { CREATION_VIDEO_MODELS, getCreationVideoModel } from '@/components/create/models';
import { estimateRunCredits } from '@/components/workflows/lib/executor';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { HANDLE_PROMPT, HANDLE_START_FRAME, type WorkflowNode } from '@/components/workflows/lib/types';
import { NodeHandle } from './NodeHandle';
import { NodeShell } from './NodeShell';
const MODEL_OPTIONS = CREATION_VIDEO_MODELS.map((model) => ({
  value: model.id,
  label: model.label,
  description:
    model.id === 'kling-3-0-video'
      ? 'Std / Pro / 4K · 6-8s'
      : `Up to ${model.durations.at(-1)}s, priced by resolution`,
}));
const QUALITY_OPTIONS = [
  { value: 'std', label: 'Standard' },
  { value: 'pro', label: 'Pro' },
  { value: '4K', label: '4K' },
] as const;
export function VideoGenerateNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const visible = useIsModelVisible();
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  const model =
    getCreationVideoModel(typeof data.model === 'string' ? data.model : '') ?? CREATION_VIDEO_MODELS[0];
  const isKling = model.id === 'kling-3-0-video';
  const cost = estimateRunCredits([
    { id, type: 'videoGenerate', position: { x: 0, y: 0 }, data } as WorkflowNode,
  ]).total;
  const duration = model.durations.includes(Number(data.durationSeconds))
    ? Number(data.durationSeconds)
    : model.durations[0];
  const aspect =
    typeof data.aspectRatio === 'string' && model.aspectRatios.includes(data.aspectRatio)
      ? data.aspectRatio
      : model.aspectRatios[0];
  const resolution: string =
    typeof data.resolution === 'string' && (model.resolutions as string[] | undefined)?.includes(data.resolution)
      ? data.resolution
      : (model.resolutions?.[0] ?? '720p');
  const resolutionOptions: {
    value: string;
    label: string;
  }[] = (model.resolutions ?? []).map((entry) => ({
    value: entry,
    label: entry,
  }));
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="videoGenerate"
      status={data.status}
      selected={selected}
      creditCost={cost}
      icon={Film}
      wide
    >
      <NodeHandle kind="target" handleId={HANDLE_PROMPT} side="left" top={32} label="Prompt" />
      <NodeHandle kind="target" handleId={HANDLE_START_FRAME} side="left" top={56} label="Start" />

      <div className="flex flex-col gap-2.5 pt-1">
        <Select
          value={model.id}
          onValueChange={(value) => {
            const next = getCreationVideoModel(value);
            if (!next) return;
            updateNodeData(id, {
              model: next.id,
              aspectRatio: next.aspectRatios.includes(aspect) ? aspect : next.aspectRatios[0],
              durationSeconds: next.durations.includes(duration) ? duration : next.durations[0],
              ...(next.id === 'kling-3-0-video'
                ? { mode: data.mode ?? 'std', resolution: undefined }
                : { resolution: next.resolutions?.[0] ?? '720p', mode: undefined }),
            });
          }}
        >
          <SelectTrigger aria-label="Model" size="sm" className="nodrag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODEL_OPTIONS.filter((option) => visible('create_video', option.value)).map((option) => (
              <SelectItem key={option.value} value={option.value} description={option.description}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isKling ? (
          <Segmented
            aria-label="Quality"
            options={QUALITY_OPTIONS}
            value={data.mode ?? 'std'}
            onValueChange={(value) => updateNodeData(id, { mode: value })}
            size="sm"
            className="nodrag"
          />
        ) : resolutionOptions.length > 0 ? (
          <Segmented
            aria-label="Resolution"
            options={resolutionOptions}
            value={resolution}
            onValueChange={(value) => updateNodeData(id, { resolution: value })}
            size="sm"
            className="nodrag"
          />
        ) : null}

        <Select value={aspect} onValueChange={(value) => updateNodeData(id, { aspectRatio: value })}>
          <SelectTrigger aria-label="Aspect ratio" size="sm" className="nodrag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {model.aspectRatios.map((ratio) => (
              <SelectItem key={ratio} value={ratio}>
                {ratio}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="nodrag flex items-center justify-between gap-2">
          <span className="mosh-kicker text-[10px] text-mosh-faint">Length</span>
          <NumberStepper
            aria-label="Video length in seconds"
            value={duration}
            onValueChange={(value) => updateNodeData(id, { durationSeconds: value })}
            min={model.durations[0]}
            max={model.durations[model.durations.length - 1]}
            step={1}
            format={(n) => `${n}s`}
            size="sm"
          />
        </div>
      </div>

      {data.resultUrl ? (
        <video
          src={data.resultUrl}
          controls
          muted
          playsInline
          className="nodrag mt-2 w-full rounded-mosh-sm ring-1 ring-inset ring-mosh-line"
        />
      ) : null}
      {data.errorMsg ? <p className="mt-1.5 text-[10.5px] text-mosh-danger-text">{data.errorMsg}</p> : null}
    </NodeShell>
  );
}
