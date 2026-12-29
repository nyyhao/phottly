import type { Edge, Node, Viewport } from '@xyflow/react';
import type { CreationImageModelId, CreationVideoModelId } from '@/components/create/models';
import { PHOTOSHOOT_MODE_RULES } from '@/config/photoshoot-modes';
import type { ImageRenderModel } from '@/lib/pricing/platform-economics';
export const HANDLE_PROMPT = 'prompt';
export const HANDLE_IMAGE = 'image';
export const HANDLE_START_FRAME = 'startFrame';
export type WorkflowHandleType = typeof HANDLE_PROMPT | typeof HANDLE_IMAGE | typeof HANDLE_START_FRAME;
export type WorkflowNodeType = 'prompt' | 'imageInput' | 'imageGenerate' | 'videoGenerate' | 'studioMode' | 'note';
export type StudioWorkflowMode = 'photoshoot' | 'wall_text' | 'newreal' | 'custom';
export const STUDIO_MODE_DEFAULT_FRAMES: Record<StudioWorkflowMode, number> = {
  photoshoot: PHOTOSHOOT_MODE_RULES.photoshoot.defaultValue,
  wall_text: PHOTOSHOOT_MODE_RULES.wall_text.defaultValue,
  newreal: PHOTOSHOOT_MODE_RULES.newreal.defaultValue,
  custom: PHOTOSHOOT_MODE_RULES.custom.defaultValue,
};
export type WorkflowNodeStatus = 'idle' | 'queued' | 'running' | 'done' | 'error' | 'skipped';
export type WorkflowNodeData = {
  label: string;
  status: WorkflowNodeStatus;
  text?: string;
  assetUrl?: string;
  thumbnailUrl?: string;
  assetId?: string;
  model?: CreationImageModelId | CreationVideoModelId;
  aspectRatio?: string;
  mode?: 'std' | 'pro' | '4K';
  resolution?: string;
  durationSeconds?: number;
  studioGenerationMode?: StudioWorkflowMode;
  avatarAssetId?: string;
  avatarName?: string;
  avatarThumbUrl?: string;
  frameCount?: number;
  lighting?: 'dark' | 'mix' | 'bright';
  renderModel?: ImageRenderModel;
  resultUrl?: string;
  resultUrls?: string[];
  resultAssetType?: 'image' | 'video';
  errorMsg?: string;
  generationId?: string;
  [key: string]: unknown;
};
export type WorkflowNode = Node<WorkflowNodeData>;
export type WorkflowEdge = Edge;
export type WorkflowGraph = {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport?: Viewport;
  nodeCounters?: Record<string, number>;
};
export const NODE_TYPE_LABELS: Record<WorkflowNodeType, string> = {
  prompt: 'Prompt',
  imageInput: 'Image',
  imageGenerate: 'Generate image',
  videoGenerate: 'Generate video',
  studioMode: 'Studio mode',
  note: 'Note',
};
export const SOURCE_HANDLE_BY_TYPE: Record<WorkflowNodeType, WorkflowHandleType | null> = {
  prompt: HANDLE_PROMPT,
  imageInput: HANDLE_IMAGE,
  imageGenerate: HANDLE_IMAGE,
  videoGenerate: null,
  studioMode: HANDLE_IMAGE,
  note: null,
};
export const TARGET_HANDLES_BY_TYPE: Record<WorkflowNodeType, WorkflowHandleType[]> = {
  prompt: [],
  imageInput: [],
  imageGenerate: [HANDLE_PROMPT, HANDLE_IMAGE],
  videoGenerate: [HANDLE_PROMPT, HANDLE_START_FRAME],
  studioMode: [HANDLE_PROMPT],
  note: [],
};
