'use client';
import { create } from 'zustand';
import { addEdge, type Connection, type OnEdgesChange, type OnNodesChange, type Viewport } from '@xyflow/react';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  HANDLE_START_FRAME,
  NODE_TYPE_LABELS,
  SOURCE_HANDLE_BY_TYPE,
  TARGET_HANDLES_BY_TYPE,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowHandleType,
  type WorkflowNode,
  type WorkflowNodeData,
  type WorkflowNodeType,
} from './types';
import { getCreationImageModel } from '@/components/create/models';
const MAX_UNDO_DEPTH = 50;
type Snapshot = {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};
type StickyDefaults = Partial<
  Pick<WorkflowNodeData, 'model' | 'aspectRatio' | 'mode' | 'resolution' | 'durationSeconds'>
>;
type WorkflowStoreState = {
  workflowId: string | null;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport: Viewport | null;
  nodeCounters: Record<string, number>;
  dirty: boolean;
  running: boolean;
  lastConnectError: string | null;
  lightbox: {
    urls: string[];
    index: number;
  } | null;
  stickyDefaults: Partial<Record<WorkflowNodeType, StickyDefaults>>;
  undoStack: Snapshot[];
  redoStack: Snapshot[];
  loadWorkflow: (row: { id: string; name: string; data: unknown }) => void;
  reset: () => void;
  setName: (name: string) => void;
  setViewport: (viewport: Viewport) => void;
  markSaved: () => void;
  setRunning: (running: boolean) => void;
  clearConnectError: () => void;
  setLightbox: (
    lightbox: {
      urls: string[];
      index: number;
    } | null,
  ) => void;
  onNodesChange: OnNodesChange<WorkflowNode>;
  onEdgesChange: OnEdgesChange<WorkflowEdge>;
  onConnect: (connection: Connection) => void;
  addNode: (
    type: WorkflowNodeType,
    position: {
      x: number;
      y: number;
    },
    data?: Partial<WorkflowNodeData>,
  ) => WorkflowNode;
  updateNodeData: (nodeId: string, patch: Partial<WorkflowNodeData>) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  undo: () => void;
  redo: () => void;
};
function createsCycle(edges: WorkflowEdge[], source: string, target: string): boolean {
  if (source === target) return true;
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }
  const stack = [target];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === source) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const next of adjacency.get(current) ?? []) {
      stack.push(next);
    }
  }
  return false;
}
let nodeIdCounter = 0;
function nextNodeId(): string {
  nodeIdCounter += 1;
  return `n-${Date.now().toString(36)}-${nodeIdCounter}`;
}
export const useWorkflowStore = create<WorkflowStoreState>((set, get) => {
  const pushUndo = () => {
    const { nodes, edges, undoStack } = get();
    const snapshot: Snapshot = {
      nodes: structuredClone(nodes),
      edges: structuredClone(edges),
    };
    set({
      undoStack: [...undoStack.slice(-(MAX_UNDO_DEPTH - 1)), snapshot],
      redoStack: [],
    });
  };
  return {
    workflowId: null,
    name: 'Untitled workflow',
    nodes: [],
    edges: [],
    viewport: null,
    nodeCounters: {},
    dirty: false,
    running: false,
    lastConnectError: null,
    lightbox: null,
    stickyDefaults: {},
    undoStack: [],
    redoStack: [],
    loadWorkflow: (row) => {
      const graph = (row.data ?? {}) as Partial<WorkflowGraph>;
      const nodes = Array.isArray(graph.nodes) ? (graph.nodes as WorkflowNode[]) : [];
      set({
        workflowId: row.id,
        name: row.name,
        nodes: nodes.map((node) => ({
          ...node,
          data: {
            ...node.data,
            status: node.data.status === 'done' || node.data.status === 'error' ? node.data.status : 'idle',
          },
        })),
        edges: Array.isArray(graph.edges) ? (graph.edges as WorkflowEdge[]) : [],
        viewport: graph.viewport ?? null,
        nodeCounters: graph.nodeCounters ?? {},
        dirty: false,
        running: false,
        lastConnectError: null,
        undoStack: [],
        redoStack: [],
      });
    },
    reset: () =>
      set({
        workflowId: null,
        name: 'Untitled workflow',
        nodes: [],
        edges: [],
        viewport: null,
        nodeCounters: {},
        dirty: false,
        running: false,
        lastConnectError: null,
        undoStack: [],
        redoStack: [],
      }),
    setName: (name) => set({ name, dirty: true }),
    setViewport: (viewport) => set({ viewport }),
    markSaved: () => set({ dirty: false }),
    setRunning: (running) => set({ running }),
    clearConnectError: () => set({ lastConnectError: null }),
    setLightbox: (lightbox) => set({ lightbox }),
    onNodesChange: (changes) => {
      const meaningful = changes
        .toArray()
        .some((change) => change.type !== 'select' && change.type !== 'dimensions');
      set((state) => ({
        nodes: changes.applyTo(state.nodes),
        dirty: state.dirty || meaningful,
      }));
    },
    onEdgesChange: (changes) => {
      const removing = changes.toArray().some((change) => change.type === 'remove');
      if (removing) pushUndo();
      set((state) => ({
        edges: changes.applyTo(state.edges),
        dirty: state.dirty || changes.toArray().some((change) => change.type !== 'select'),
      }));
    },
    onConnect: (connection) => {
      const { nodes, edges } = get();
      const sourceNode = nodes.find((node) => node.id === connection.source);
      const targetNode = nodes.find((node) => node.id === connection.target);
      if (!sourceNode || !targetNode) return;
      const sourceType = (sourceNode.type ?? 'note') as WorkflowNodeType;
      const targetType = (targetNode.type ?? 'note') as WorkflowNodeType;
      const emitted = SOURCE_HANDLE_BY_TYPE[sourceType];
      if (!emitted) {
        set({ lastConnectError: `${NODE_TYPE_LABELS[sourceType]} has no output.` });
        return;
      }
      const targetHandle = (connection.targetHandle ?? '') as WorkflowHandleType;
      if (!TARGET_HANDLES_BY_TYPE[targetType].includes(targetHandle)) {
        set({
          lastConnectError: `${NODE_TYPE_LABELS[targetType]} does not accept that input.`,
        });
        return;
      }
      const compatible =
        (emitted === HANDLE_PROMPT && targetHandle === HANDLE_PROMPT) ||
        (emitted === HANDLE_IMAGE && (targetHandle === HANDLE_IMAGE || targetHandle === HANDLE_START_FRAME));
      if (!compatible) {
        set({
          lastConnectError: `${NODE_TYPE_LABELS[sourceType]} output cannot feed ${targetHandle === HANDLE_PROMPT ? 'a prompt' : targetHandle === HANDLE_START_FRAME ? 'a start frame' : 'an image'} input.`,
        });
        return;
      }
      if (createsCycle(edges, connection.source, connection.target)) {
        set({ lastConnectError: 'That connection would create a loop.' });
        return;
      }
      const incoming = edges.filter(
        (edge) => edge.target === connection.target && edge.targetHandle === targetHandle,
      );
      if (targetHandle === HANDLE_PROMPT || targetHandle === HANDLE_START_FRAME) {
        if (incoming.length >= 1) {
          set({
            lastConnectError:
              targetHandle === HANDLE_PROMPT
                ? 'Only one prompt can feed this node — remove the existing connection first.'
                : 'Only one start frame is allowed — remove the existing connection first.',
          });
          return;
        }
      } else if (targetType === 'imageGenerate') {
        const modelId = typeof targetNode.data.model === 'string' ? targetNode.data.model : '';
        const maxRefs = getCreationImageModel(modelId)?.maxRefImages ?? 8;
        if (incoming.length >= maxRefs) {
          set({
            lastConnectError: `This model takes at most ${maxRefs} reference images.`,
          });
          return;
        }
      }
      pushUndo();
      set((state) => ({
        edges: addEdge({ ...connection, sourceHandle: emitted }, state.edges),
        dirty: true,
        lastConnectError: null,
      }));
    },
    addNode: (type, position, data) => {
      pushUndo();
      const { nodeCounters, stickyDefaults } = get();
      const count = (nodeCounters[type] ?? 0) + 1;
      const sticky = type === 'imageGenerate' || type === 'videoGenerate' ? (stickyDefaults[type] ?? {}) : {};
      const node: WorkflowNode = {
        id: nextNodeId(),
        type,
        position,
        data: {
          label: `${type === 'imageGenerate' ? 'Render' : type === 'videoGenerate' ? 'Video' : NODE_TYPE_LABELS[type]} ${count}`,
          status: 'idle',
          ...(type === 'imageGenerate' ? { model: 'nano-banana-2', aspectRatio: '1:1' } : {}),
          ...(type === 'videoGenerate'
            ? { model: 'kling-3-0-video', mode: 'std', durationSeconds: 6, aspectRatio: '9:16' }
            : {}),
          ...(type === 'studioMode'
            ? {
                studioGenerationMode: 'photoshoot',
                frameCount: 6,
                lighting: 'mix',
                renderModel: 'nano-banana-2',
              }
            : {}),
          ...sticky,
          ...data,
        },
      };
      set((state) => ({
        nodes: [...state.nodes, node],
        nodeCounters: { ...state.nodeCounters, [type]: count },
        dirty: true,
      }));
      return node;
    },
    updateNodeData: (nodeId, patch) => {
      set((state) => {
        const node = state.nodes.find((entry) => entry.id === nodeId);
        const type = (node?.type ?? null) as WorkflowNodeType | null;
        const stickyPatch: StickyDefaults = {};
        if (type === 'imageGenerate' || type === 'videoGenerate') {
          for (const key of ['model', 'aspectRatio', 'mode', 'resolution', 'durationSeconds'] as const) {
            if (patch[key] !== undefined) {
              (stickyPatch as Record<string, unknown>)[key] = patch[key];
            }
          }
        }
        return {
          nodes: state.nodes.map((entry) =>
            entry.id === nodeId ? { ...entry, data: { ...entry.data, ...patch } } : entry,
          ),
          stickyDefaults:
            type && Object.keys(stickyPatch).length > 0
              ? {
                  ...state.stickyDefaults,
                  [type]: { ...state.stickyDefaults[type], ...stickyPatch },
                }
              : state.stickyDefaults,
          dirty: true,
        };
      });
    },
    deleteSelection: () => {
      const { nodes, edges } = get();
      const selectedIds = new Set(nodes.filter((node) => node.selected).map((node) => node.id));
      const selectedEdgeIds = new Set(edges.filter((edge) => edge.selected).map((edge) => edge.id));
      if (selectedIds.size === 0 && selectedEdgeIds.size === 0) return;
      pushUndo();
      set((state) => ({
        nodes: state.nodes.filter((node) => !selectedIds.has(node.id)),
        edges: state.edges.filter(
          (edge) =>
            !selectedEdgeIds.has(edge.id) && !selectedIds.has(edge.source) && !selectedIds.has(edge.target),
        ),
        dirty: true,
      }));
    },
    duplicateSelection: () => {
      const { nodes } = get();
      const selected = nodes.filter((node) => node.selected);
      if (selected.length === 0) return;
      pushUndo();
      const idMap = new Map<string, string>();
      const clones = selected.map((node) => {
        const id = nextNodeId();
        idMap.set(node.id, id);
        return {
          ...structuredClone(node),
          id,
          position: { x: node.position.x + 32, y: node.position.y + 32 },
          selected: true,
          data: { ...structuredClone(node.data), status: 'idle' as const, generationId: undefined },
        };
      });
      set((state) => ({
        nodes: [...state.nodes.map((node) => ({ ...node, selected: false })), ...clones],
        edges: [
          ...state.edges,
          ...state.edges
            .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
            .map((edge) => ({
              ...edge,
              id: `${edge.id}-copy-${idMap.get(edge.source)}`,
              source: idMap.get(edge.source)!,
              target: idMap.get(edge.target)!,
              selected: false,
            })),
        ],
        dirty: true,
      }));
    },
    undo: () => {
      const { undoStack, nodes, edges } = get();
      const snapshot = undoStack[undoStack.length - 1];
      if (!snapshot) return;
      set((state) => ({
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
        nodes: snapshot.nodes,
        edges: snapshot.edges,
        dirty: true,
      }));
    },
    redo: () => {
      const { redoStack, nodes, edges } = get();
      const snapshot = redoStack[redoStack.length - 1];
      if (!snapshot) return;
      set((state) => ({
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
        nodes: snapshot.nodes,
        edges: snapshot.edges,
        dirty: true,
      }));
    },
  };
});
export function serializeGraph(
  state: Pick<WorkflowStoreState, 'nodes' | 'edges' | 'viewport' | 'nodeCounters'>,
): WorkflowGraph {
  return {
    nodes: state.nodes.map((node) => ({
      ...node,
      selected: undefined,
      dragging: undefined,
    })) as WorkflowNode[],
    edges: state.edges.map((edge) => ({ ...edge, selected: undefined })) as WorkflowEdge[],
    viewport: state.viewport ?? undefined,
    nodeCounters: state.nodeCounters,
  };
}
