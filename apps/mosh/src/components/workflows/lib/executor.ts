import {
  getCreationCreditCost,
  type CreationCostRequest,
  type CreationImageModelId,
} from '@/components/create/models';
import { clampPhotoshootFrameCount } from '@/config/photoshoot-modes';
import { getPersonaPhotoshootPlatformCreditCost, type Seedance2Variant } from '@/lib/pricing/platform-economics';
import { type WorkflowNode, type WorkflowNodeType } from './types';
function nodeType(node: WorkflowNode): WorkflowNodeType {
  return (node.type ?? 'note') as WorkflowNodeType;
}
function costRequestForNode(node: WorkflowNode): CreationCostRequest | null {
  const type = nodeType(node);
  if (type === 'imageGenerate') {
    const model = (node.data.model ?? 'nano-banana-2') as CreationImageModelId;
    return { type: 'image', model };
  }
  if (type === 'videoGenerate') {
    const model = node.data.model ?? 'kling-3-0-video';
    if (model === 'kling-3-0-video') {
      return {
        type: 'video',
        model,
        mode: node.data.mode ?? 'std',
        durationSeconds: (node.data.durationSeconds ?? 6) as 6 | 7 | 8,
      };
    }
    return {
      type: 'video',
      model: model as Seedance2Variant,
      resolution: (node.data.resolution ?? '720p') as '480p' | '720p' | '1080p',
      durationSeconds: node.data.durationSeconds ?? 5,
    };
  }
  return null;
}
type RunCostEstimate = {
  total: number;
  perNode: Record<string, number>;
};
export function estimateStudioNodeCredits(node: WorkflowNode): number {
  const mode = node.data.studioGenerationMode ?? 'photoshoot';
  const frameCount = clampPhotoshootFrameCount(node.data.frameCount, mode);
  return getPersonaPhotoshootPlatformCreditCost({
    resolution: '1K',
    frameCount,
    generationMode: mode === 'newreal' ? 'newreal' : mode,
    model: node.data.renderModel ?? 'nano-banana-2',
  });
}
export function estimateRunCredits(nodes: WorkflowNode[]): RunCostEstimate {
  const perNode: Record<string, number> = {};
  let total = 0;
  for (const node of nodes) {
    if (nodeType(node) === 'studioMode') {
      const cost = estimateStudioNodeCredits(node);
      perNode[node.id] = cost;
      total += cost;
      continue;
    }
    const request = costRequestForNode(node);
    if (!request) continue;
    try {
      const cost = getCreationCreditCost(request);
      perNode[node.id] = cost;
      total += cost;
    } catch {
      perNode[node.id] = 0;
    }
  }
  return { total, perNode };
}
