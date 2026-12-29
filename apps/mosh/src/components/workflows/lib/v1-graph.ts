import { STUDIO_MODE_KEYS as STUDIO_MODE_TO_V1 } from './available-models';
import { clampPhotoshootFrameCount } from '@/config/photoshoot-modes';
import { CREATE_IMAGE_ASPECT_RATIOS as CREATE_IMAGE_ASPECT_RATIO_LIST } from '@/modes/create-image/definition';
import {
  CREATE_VIDEO_ASPECT_RATIOS as CREATE_VIDEO_ASPECT_RATIO_LIST,
  CREATE_VIDEO_DURATIONS_SECONDS,
} from '@/modes/create-video/definition';
import { ULTRAREAL_SELFIES_LIGHTING } from '@/modes/ultrareal-selfies/definition';
import { VIDEO_QUALITIES as VIDEO_QUALITY_LIST } from '@/server/contexts/generation/domain/models/render-spec';
import type { StudioWorkflowMode, WorkflowGraph } from './types';
import { HANDLE_IMAGE, HANDLE_PROMPT, HANDLE_START_FRAME, SOURCE_HANDLE_BY_TYPE } from './types';
type V1SocketKind = 'text' | 'image';
type V1Socket = {
  field: string;
  kind: V1SocketKind;
  required: boolean;
  multiple: boolean;
};
export type V1Node =
  | {
      id: string;
      kind: 'prompt';
      text: string;
    }
  | {
      id: string;
      kind: 'image_input';
      assetId: string;
    }
  | {
      id: string;
      kind: 'generation';
      mode: string;
      model?: string;
      outputKind: 'image' | 'video';
      subjectPersonaId: string | null;
      outputs: number;
      input: Record<string, unknown>;
      sockets: V1Socket[];
    };
export type V1Edge = {
  id: string;
  source: string;
  target: string;
  targetField: string;
};
export type V1Graph = {
  nodes: V1Node[];
  edges: V1Edge[];
};
type V1Translation = {
  graph: V1Graph;
  notes: string[];
};
const CREATE_IMAGE_ASPECT_RATIOS = new Set<string>(CREATE_IMAGE_ASPECT_RATIO_LIST);
const CREATE_VIDEO_ASPECT_RATIOS = new Set<string>(CREATE_VIDEO_ASPECT_RATIO_LIST);
const VIDEO_QUALITIES = new Set<string>(VIDEO_QUALITY_LIST);
const VIDEO_DURATIONS = new Set<number>(CREATE_VIDEO_DURATIONS_SECONDS);
const ULTRAREAL_LIGHTING = new Set<string>(ULTRAREAL_SELFIES_LIGHTING);
const V1_ID = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const V1_MODE_TO_STUDIO: Record<string, StudioWorkflowMode> = Object.fromEntries(
  Object.entries(STUDIO_MODE_TO_V1).map(([legacy, v1]) => [v1, legacy]),
) as Record<string, StudioWorkflowMode>;
function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
function uuid(value: unknown): string | null {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}
function validId(value: unknown): value is string {
  return typeof value === 'string' && V1_ID.test(value);
}
function socketFieldFor(mode: string, handle: string): string | null {
  if (handle === HANDLE_PROMPT) {
    return ['create_image', 'create_video', 'custom_scene'].includes(mode) ? 'prompt' : null;
  }
  if (handle === HANDLE_IMAGE) {
    return mode === 'create_image' ? 'referenceAssetIds' : null;
  }
  if (handle === HANDLE_START_FRAME) {
    return mode === 'create_video' ? 'startFrameAssetId' : null;
  }
  return null;
}
const SOCKET_FIELD_META: Record<
  string,
  {
    kind: V1SocketKind;
    multiple: boolean;
  }
> = {
  prompt: { kind: 'text', multiple: false },
  referenceAssetIds: { kind: 'image', multiple: true },
  startFrameAssetId: { kind: 'image', multiple: false },
};
export function legacyDocToV1Graph(data: unknown): V1Translation {
  const notes: string[] = [];
  const doc = isObj(data) ? data : {};
  const rawNodes = Array.isArray(doc.nodes) ? doc.nodes : [];
  const rawEdges = Array.isArray(doc.edges) ? doc.edges : [];
  const incomingByTarget = new Map<
    string,
    Array<{
      handle: string;
      sourceId: string;
    }>
  >();
  for (const raw of rawEdges) {
    if (!isObj(raw) || typeof raw.target !== 'string') continue;
    const list = incomingByTarget.get(raw.target) ?? [];
    list.push({
      handle: typeof raw.targetHandle === 'string' ? raw.targetHandle : '',
      sourceId: typeof raw.source === 'string' ? raw.source : '',
    });
    incomingByTarget.set(raw.target, list);
  }
  const nodes: V1Node[] = [];
  const dropped = new Set<string>();
  for (const raw of rawNodes) {
    if (!isObj(raw) || !validId(raw.id)) {
      notes.push('dropped a node without a usable id');
      continue;
    }
    const id = raw.id;
    const nodeData = isObj(raw.data) ? raw.data : {};
    const type = typeof raw.type === 'string' ? raw.type : 'note';
    const incoming = incomingByTarget.get(id) ?? [];
    if (type === 'note') {
      dropped.add(id);
      notes.push(`node "${id}" is a note annotation — kept in layout, absent from the executable graph`);
      continue;
    }
    if (type === 'prompt') {
      const value = text(nodeData.text);
      if (!value) {
        dropped.add(id);
        notes.push(`prompt node "${id}" has no text — a canvas placeholder, dropped`);
        continue;
      }
      nodes.push({ id, kind: 'prompt', text: value });
      continue;
    }
    if (type === 'imageInput') {
      const assetId = uuid(nodeData.assetId);
      if (!assetId) {
        dropped.add(id);
        notes.push(`image input "${id}" has no asset picked — a canvas placeholder, dropped`);
        continue;
      }
      nodes.push({ id, kind: 'image_input', assetId });
      continue;
    }
    if (type !== 'imageGenerate' && type !== 'videoGenerate' && type !== 'studioMode') {
      dropped.add(id);
      notes.push(`node "${id}" has unknown type "${type}" — dropped`);
      continue;
    }
    const ownPrompt = text(nodeData.text);
    const promptEdge = incoming.some((entry) => entry.handle === HANDLE_PROMPT);
    const node: Extract<
      V1Node,
      {
        kind: 'generation';
      }
    > = {
      id,
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      subjectPersonaId: null,
      outputs: 1,
      input: {},
      sockets: [],
    };
    if (type === 'imageGenerate') {
      const aspectRatio = text(nodeData.aspectRatio);
      if (CREATE_IMAGE_ASPECT_RATIOS.has(aspectRatio)) node.input.aspectRatio = aspectRatio;
      if (text(nodeData.model)) node.model = text(nodeData.model);
    } else if (type === 'videoGenerate') {
      node.mode = 'create_video';
      if (text(nodeData.model)) node.model = text(nodeData.model);
      node.outputKind = 'video';
      const aspectRatio = text(nodeData.aspectRatio);
      if (CREATE_VIDEO_ASPECT_RATIOS.has(aspectRatio)) node.input.aspectRatio = aspectRatio;
      const duration = Number(nodeData.durationSeconds);
      if (VIDEO_DURATIONS.has(duration)) node.input.durationSeconds = duration;
      const quality = node.model?.startsWith('seedance-')
        ? text(nodeData.resolution) || '720p'
        : text(nodeData.mode) || text(nodeData.resolution);
      if (VIDEO_QUALITIES.has(quality)) node.input.quality = quality;
    } else {
      let subMode = (
        typeof nodeData.studioGenerationMode === 'string' ? nodeData.studioGenerationMode : 'photoshoot'
      ) as StudioWorkflowMode;
      if ((subMode as string) === 'social_magic') {
        notes.push(`node "${id}": UltraReal Fits was retired — converted to UltraReal Selfies`);
        subMode = 'newreal';
      }
      node.mode = STUDIO_MODE_TO_V1[subMode] ?? 'posts';
      node.subjectPersonaId = uuid(nodeData.avatarAssetId);
      node.outputs = clampPhotoshootFrameCount(
        nodeData.frameCount,
        subMode in STUDIO_MODE_TO_V1 ? subMode : 'photoshoot',
      );
      const lighting = text(nodeData.lighting);
      if (ULTRAREAL_LIGHTING.has(lighting) && node.mode === 'ultrareal_selfies') {
        node.input.lighting = lighting;
      }
      if (text(nodeData.renderModel)) node.model = text(nodeData.renderModel);
    }
    if (
      ownPrompt &&
      !promptEdge &&
      node.mode !== 'posts' &&
      node.mode !== 'selfies' &&
      node.mode !== 'ultrareal_selfies'
    ) {
      node.input.prompt = ownPrompt;
    }
    const declared = new Set<string>();
    for (const entry of incoming) {
      const field = socketFieldFor(node.mode, entry.handle);
      if (!field) {
        notes.push(
          `edge into node "${id}" handle "${entry.handle}" feeds no input on mode "${node.mode}" — dropped`,
        );
        continue;
      }
      if (declared.has(field)) continue;
      declared.add(field);
      node.sockets.push({
        field,
        kind: SOCKET_FIELD_META[field].kind,
        required: false,
        multiple: SOCKET_FIELD_META[field].multiple,
      });
    }
    nodes.push(node);
  }
  const kept = new Set(nodes.map((node) => node.id));
  const modeById = new Map(nodes.map((node) => [node.id, node.kind === 'generation' ? node.mode : null]));
  const edges: V1Edge[] = [];
  const edgeIds = new Set<string>();
  const filledSingle = new Set<string>();
  rawEdges.forEach((raw, index) => {
    if (!isObj(raw) || !validId(raw.source) || !validId(raw.target)) return;
    if (!kept.has(raw.source) || !kept.has(raw.target)) return;
    const handle = typeof raw.targetHandle === 'string' ? raw.targetHandle : '';
    const mode = modeById.get(raw.target);
    if (mode === null || mode === undefined) {
      notes.push(`edge "${String(raw.id ?? index)}" targets a source node — sources take no inputs, dropped`);
      return;
    }
    const field = socketFieldFor(mode, handle);
    if (!field) return;
    if (!SOCKET_FIELD_META[field].multiple) {
      const key = `${raw.target}.${field}`;
      if (filledSingle.has(key)) {
        notes.push(`edge "${String(raw.id ?? index)}" duplicates an already-filled "${field}" input — dropped`);
        return;
      }
      filledSingle.add(key);
    }
    const id = validId(raw.id) && !edgeIds.has(raw.id) ? raw.id : `e${index}`;
    edgeIds.add(id);
    edges.push({ id, source: raw.source, target: raw.target, targetField: field });
  });
  return { graph: { nodes, edges }, notes };
}
export function v1GraphToLegacyDoc(graph: V1Graph): WorkflowGraph {
  const depth = new Map<string, number>();
  const order = new Map<string, number>();
  const remaining = new Map(graph.nodes.map((node) => [node.id, node]));
  let layer = 0;
  while (remaining.size > 0) {
    const ready = [...remaining.values()].filter((node) =>
      graph.edges.every((edge) => edge.target !== node.id || !remaining.has(edge.source)),
    );
    const wave = ready.length > 0 ? ready : [...remaining.values()];
    wave.forEach((node, index) => {
      depth.set(node.id, layer);
      order.set(node.id, index);
      remaining.delete(node.id);
    });
    layer += 1;
  }
  const nodes = graph.nodes.map((node) => {
    const base = {
      id: node.id,
      position: { x: 80 + (depth.get(node.id) ?? 0) * 300, y: 60 + (order.get(node.id) ?? 0) * 160 },
    };
    if (node.kind === 'prompt') {
      return {
        ...base,
        type: 'prompt' as const,
        data: { label: 'Prompt', status: 'idle' as const, text: node.text },
      };
    }
    if (node.kind === 'image_input') {
      return {
        ...base,
        type: 'imageInput' as const,
        data: { label: 'Image', status: 'idle' as const, assetId: node.assetId },
      };
    }
    const { prompt, quality, ...restInput } = node.input;
    const data: Record<string, unknown> = {
      label: node.id,
      status: 'idle' as const,
      ...restInput,
    };
    if (typeof prompt === 'string') data.text = prompt;
    if (quality !== undefined) {
      if (node.model?.startsWith('seedance-')) data.resolution = quality;
      else data.mode = quality;
    }
    if (node.model) {
      if (node.mode === 'create_image' || node.mode === 'create_video') data.model = node.model;
      else data.renderModel = node.model;
    }
    if (node.subjectPersonaId) data.avatarAssetId = node.subjectPersonaId;
    if (node.mode === 'create_image') return { ...base, type: 'imageGenerate' as const, data };
    if (node.mode === 'create_video') return { ...base, type: 'videoGenerate' as const, data };
    return {
      ...base,
      type: 'studioMode' as const,
      data: {
        ...data,
        studioGenerationMode: V1_MODE_TO_STUDIO[node.mode] ?? 'photoshoot',
        frameCount: node.outputs,
      },
    };
  });
  const handleFor = (field: string): string =>
    field === 'referenceAssetIds'
      ? HANDLE_IMAGE
      : field === 'startFrameAssetId'
        ? HANDLE_START_FRAME
        : HANDLE_PROMPT;
  const typeById = new Map(nodes.map((node) => [node.id, node.type]));
  const sourceHandleFor = (sourceId: string): string | undefined => {
    const type = typeById.get(sourceId);
    return type ? (SOURCE_HANDLE_BY_TYPE[type] ?? undefined) : undefined;
  };
  const edges = graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: sourceHandleFor(edge.source),
    targetHandle: handleFor(edge.targetField),
  }));
  return {
    nodes: nodes as WorkflowGraph['nodes'],
    edges: edges as WorkflowGraph['edges'],
    viewport: undefined,
    nodeCounters: {},
  };
}
