'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { type NodeProps } from '@xyflow/react';
import { Image as ImageIcon } from '@/components/mosh/icons';
import { MediaTile } from '@/components/mosh/media-tile';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { CREATION_IMAGE_MODELS, getCreationCreditCost, getCreationImageModel } from '@/components/create/models';
import { estimateRunCredits } from '@/components/workflows/lib/executor';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { HANDLE_IMAGE, HANDLE_PROMPT, type WorkflowNode } from '@/components/workflows/lib/types';
import { NodeHandle } from './NodeHandle';
import { NodeShell } from './NodeShell';
const MODEL_OPTIONS = CREATION_IMAGE_MODELS.map((model) => ({
  value: model.id,
  label: model.label,
  description: `${getCreationCreditCost({ type: 'image', model: model.id })} cr / image${model.requiresRefImage ? ' · needs a reference' : ''}`,
}));
export function ImageGenerateNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const visible = useIsModelVisible();
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  const setLightbox = useWorkflowStore((state) => state.setLightbox);
  const model =
    getCreationImageModel(typeof data.model === 'string' ? data.model : '') ?? CREATION_IMAGE_MODELS[0];
  const cost = estimateRunCredits([
    { id, type: 'imageGenerate', position: { x: 0, y: 0 }, data } as WorkflowNode,
  ]).total;
  const aspect =
    typeof data.aspectRatio === 'string' && model.aspectRatios.includes(data.aspectRatio)
      ? data.aspectRatio
      : model.aspectRatios[0];
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="imageGenerate"
      status={data.status}
      selected={selected}
      creditCost={cost}
      icon={ImageIcon}
    >
      <NodeHandle kind="target" handleId={HANDLE_PROMPT} side="left" top={32} label="Prompt" />
      <NodeHandle kind="target" handleId={HANDLE_IMAGE} side="left" top={56} label="Refs" />

      <div className="flex flex-col gap-2 pt-1">
        <Select
          value={model.id}
          onValueChange={(value) => {
            const next = getCreationImageModel(value);
            if (next)
              updateNodeData(id, {
                model: next.id,
                aspectRatio: next.aspectRatios.includes(aspect) ? aspect : next.aspectRatios[0],
              });
          }}
        >
          <SelectTrigger aria-label="Model" size="sm" className="nodrag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODEL_OPTIONS.filter((option) => visible('create_image', option.value)).map((option) => (
              <SelectItem key={option.value} value={option.value} description={option.description}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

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
      </div>

      {data.resultUrl ? (
        <MediaTile
          src={data.resultUrl}
          alt="Result"
          aspect="1/1"
          radius="sm"
          onOpen={() => setLightbox({ urls: [data.resultUrl as string], index: 0 })}
          className="nodrag mt-2 w-full"
        />
      ) : null}
      {data.errorMsg ? <p className="mt-1.5 text-[10.5px] text-mosh-danger-text">{data.errorMsg}</p> : null}

      <NodeHandle kind="source" handleId={HANDLE_IMAGE} side="right" />
    </NodeShell>
  );
}
