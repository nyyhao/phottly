'use client';
import { workflowDefaults } from './lib/available-models';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  NodeChangeset,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type FinalConnectionState,
} from '@xyflow/react';
import {
  ArrowLeft,
  Maximize2,
  Play,
  Plus,
  Redo2,
  Square,
  Type,
  Undo2,
  UserFocus,
  Workflow as WorkflowIcon,
  Zap,
} from '@/components/mosh/icons';
import '@xyflow/react/dist/style.css';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { Input } from '@/components/mosh/input';
import { Kbd, KbdGroup } from '@/components/mosh/kbd';
import { Progress } from '@/components/mosh/progress';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/mosh/sheet';
import { Tip } from '@/components/mosh/tooltip';
import { toast } from '@/components/mosh/toast';
import { ImageLightbox } from '@/components/studio/ImageLightbox';
import { estimateRunCredits } from '@/components/workflows/lib/executor';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { useWorkflowRunner } from '@/components/workflows/lib/useWorkflowRunner';
import { useWorkflowSync, type WorkflowSaveState } from '@/components/workflows/lib/useWorkflowSync';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  HANDLE_START_FRAME,
  SOURCE_HANDLE_BY_TYPE,
  TARGET_HANDLES_BY_TYPE,
  type WorkflowHandleType,
  type WorkflowNodeType,
} from '@/components/workflows/lib/types';
import { DataEdge } from './edges/DataEdge';
import { nextStepPosition } from './lib/placement';
import { NodePalette } from './NodePalette';
import { ImageGenerateNode } from './nodes/ImageGenerateNode';
import { ImageInputNode } from './nodes/ImageInputNode';
import { NoteNode } from './nodes/NoteNode';
import { PromptNode } from './nodes/PromptNode';
import { StudioModeNode } from './nodes/StudioModeNode';
import { VideoGenerateNode } from './nodes/VideoGenerateNode';
const nodeTypes = {
  prompt: PromptNode,
  imageInput: ImageInputNode,
  imageGenerate: ImageGenerateNode,
  videoGenerate: VideoGenerateNode,
  studioMode: StudioModeNode,
  note: NoteNode,
};
const edgeTypes = { data: DataEdge };
const MINIMAP_ACCENT: Record<WorkflowNodeType, string> = {
  prompt: 'var(--mosh-paper)',
  imageInput: 'var(--mosh-blush)',
  imageGenerate: 'var(--mosh-pink)',
  videoGenerate: 'var(--mosh-pink-hi)',
  studioMode: 'var(--mosh-pink)',
  note: 'var(--mosh-line-strong)',
};
const SAVE_META: Record<
  WorkflowSaveState,
  {
    dotClass: string;
    label: string;
    pulse?: boolean;
  }
> = {
  saved: { dotClass: 'bg-mosh-paper', label: 'Saved' },
  saving: { dotClass: 'bg-mosh-pink', label: 'Saving…', pulse: true },
  error: { dotClass: 'bg-mosh-danger-text', label: 'Save failed, retrying' },
  dirty: { dotClass: 'bg-mosh-faint', label: 'Unsaved changes' },
};
type QuickAddState = {
  screen: {
    x: number;
    y: number;
  };
  flow: {
    x: number;
    y: number;
  };
  sourceNodeId?: string;
  sourceHandle?: string;
};
function CanvasInner({ workflowId }: { workflowId: string }) {
  const router = useRouter();
  const nodes = useWorkflowStore((state) => state.nodes);
  const edges = useWorkflowStore((state) => state.edges);
  const name = useWorkflowStore((state) => state.name);
  const running = useWorkflowStore((state) => state.running);
  const viewport = useWorkflowStore((state) => state.viewport);
  const lastConnectError = useWorkflowStore((state) => state.lastConnectError);
  const canUndo = useWorkflowStore((state) => state.undoStack.length > 0);
  const canRedo = useWorkflowStore((state) => state.redoStack.length > 0);
  const onNodesChange = useWorkflowStore((state) => state.onNodesChange);
  const onEdgesChange = useWorkflowStore((state) => state.onEdgesChange);
  const onConnect = useWorkflowStore((state) => state.onConnect);
  const createNode = useWorkflowStore((state) => state.addNode);
  const visible = useIsModelVisible();
  const addNode = useCallback(
    (type: WorkflowNodeType, point: { x: number; y: number }) => {
      const data = workflowDefaults(type, visible, useWorkflowStore.getState().stickyDefaults[type]);
      if (!data) {
        toast.error('No enabled provider supports this step. Choose a different generator.');
        return null;
      }
      return createNode(type, point, data);
    },
    [visible, createNode],
  );
  const setName = useWorkflowStore((state) => state.setName);
  const setViewport = useWorkflowStore((state) => state.setViewport);
  const deleteSelection = useWorkflowStore((state) => state.deleteSelection);
  const duplicateSelection = useWorkflowStore((state) => state.duplicateSelection);
  const undo = useWorkflowStore((state) => state.undo);
  const redo = useWorkflowStore((state) => state.redo);
  const clearConnectError = useWorkflowStore((state) => state.clearConnectError);
  const lightbox = useWorkflowStore((state) => state.lightbox);
  const setLightbox = useWorkflowStore((state) => state.setLightbox);
  const saveState = useWorkflowSync(workflowId);
  const { run, cancel } = useWorkflowRunner();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [quickAdd, setQuickAdd] = useState<QuickAddState | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const estimate = useMemo(() => estimateRunCredits(nodes), [nodes]);
  const runProgress = useMemo(() => {
    const active = nodes.filter((node) => node.data.status !== 'idle');
    const finished = active.filter(
      (node) => node.data.status === 'done' || node.data.status === 'error' || node.data.status === 'skipped',
    );
    return { total: active.length, done: finished.length };
  }, [nodes]);
  useEffect(() => {
    if (!lastConnectError) return;
    toast.error(lastConnectError);
    const timer = setTimeout(() => clearConnectError(), 3500);
    return () => clearTimeout(timer);
  }, [lastConnectError, clearConnectError]);
  useEffect(() => {
    if (!quickAdd) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickAdd(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [quickAdd]);
  const fitAfterAdd = useRef<string | null>(null);
  useEffect(() => {
    const id = fitAfterAdd.current;
    if (!id || !nodes.find((node) => node.id === id)?.measured?.width) return;
    fitAfterAdd.current = null;
    void fitView({
      minZoom: 0.25,
      maxZoom: 1.04,
      padding: 0.16,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180,
    });
  }, [nodes, fitView]);
  const addStep = useCallback(
    (type: WorkflowNodeType) => {
      const bounds = wrapperRef.current?.getBoundingClientRect();
      const center = screenToFlowPosition({
        x: (bounds?.left ?? 0) + (bounds?.width ?? 600) / 2,
        y: (bounds?.top ?? 0) + (bounds?.height ?? 400) / 2,
      });
      const node = addNode(type, nextStepPosition(useWorkflowStore.getState().nodes, center));
      if (node) fitAfterAdd.current = node.id;
    },
    [screenToFlowPosition, addNode],
  );
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping =
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (isTyping) return;
      if (meta && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (meta && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        onNodesChange(
          new NodeChangeset<(typeof nodes)[number]>(
            nodes.map((node) => ({ id: node.id, type: 'select', selected: true })),
          ),
        );
        return;
      }
      if (meta && event.key === 'Enter') {
        event.preventDefault();
        if (!running && estimate.total > 0) void run();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelection();
      }
    },
    [nodes, undo, redo, duplicateSelection, deleteSelection, onNodesChange, running, estimate.total, run],
  );
  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      if (connectionState.isValid) return;
      const fromNode = connectionState.fromNode;
      const fromHandle = connectionState.fromHandle;
      if (!fromNode || !fromHandle || fromHandle.type !== 'source') return;
      const clientX = 'clientX' in event ? event.clientX : (event.changedTouches[0]?.clientX ?? 0);
      const clientY = 'clientY' in event ? event.clientY : (event.changedTouches[0]?.clientY ?? 0);
      const bounds = wrapperRef.current?.getBoundingClientRect();
      setQuickAdd({
        screen: {
          x: Math.min(clientX - (bounds?.left ?? 0), (bounds?.width ?? 600) - 250),
          y: Math.min(clientY - (bounds?.top ?? 0), (bounds?.height ?? 400) - 320),
        },
        flow: screenToFlowPosition({ x: clientX, y: clientY }),
        sourceNodeId: fromNode.id,
        sourceHandle: fromHandle.id ?? HANDLE_IMAGE,
      });
    },
    [screenToFlowPosition],
  );
  const handleDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      if (!(event.target as HTMLElement).classList.contains('react-flow__pane')) return;
      const bounds = wrapperRef.current?.getBoundingClientRect();
      const x = event.clientX - (bounds?.left ?? 0);
      const y = event.clientY - (bounds?.top ?? 0);
      setQuickAdd({
        screen: {
          x: Math.min(x, (bounds?.width ?? 600) - 250),
          y: Math.min(y, (bounds?.height ?? 400) - 320),
        },
        flow: screenToFlowPosition({ x: event.clientX, y: event.clientY }),
      });
    },
    [screenToFlowPosition],
  );
  const quickAddFilter = useCallback(
    (type: WorkflowNodeType) => {
      if (!quickAdd?.sourceHandle) return true;
      const emitted = quickAdd.sourceHandle;
      const accepted = TARGET_HANDLES_BY_TYPE[type];
      if (emitted === HANDLE_PROMPT) return accepted.includes(HANDLE_PROMPT);
      return accepted.includes(HANDLE_IMAGE) || accepted.includes(HANDLE_START_FRAME);
    },
    [quickAdd],
  );
  const handleQuickAddPick = useCallback(
    (type: WorkflowNodeType) => {
      if (!quickAdd) return;
      const node = addNode(type, quickAdd.flow);
      if (!node) return;
      if (quickAdd.sourceNodeId && quickAdd.sourceHandle) {
        const emitted = quickAdd.sourceHandle;
        const accepted = TARGET_HANDLES_BY_TYPE[type];
        const targetHandle =
          emitted === HANDLE_PROMPT
            ? HANDLE_PROMPT
            : accepted.includes(HANDLE_IMAGE)
              ? HANDLE_IMAGE
              : HANDLE_START_FRAME;
        onConnect({
          source: quickAdd.sourceNodeId,
          sourceHandle: emitted,
          target: node.id,
          targetHandle,
        });
      }
      setQuickAdd(null);
    },
    [quickAdd, addNode, onConnect],
  );
  const isValidConnection = useCallback(
    (connection: Connection | Edge) => {
      const sourceNode = nodes.find((node) => node.id === connection.source);
      const targetNode = nodes.find((node) => node.id === connection.target);
      if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) return false;
      const sourceType = (sourceNode.type ?? 'note') as WorkflowNodeType;
      const targetType = (targetNode.type ?? 'note') as WorkflowNodeType;
      const emitted = SOURCE_HANDLE_BY_TYPE[sourceType];
      const targetHandle = (connection.targetHandle ?? '') as WorkflowHandleType;
      if (!emitted || !TARGET_HANDLES_BY_TYPE[targetType].includes(targetHandle)) return false;
      if (emitted === HANDLE_PROMPT) return targetHandle === HANDLE_PROMPT;
      return targetHandle === HANDLE_IMAGE || targetHandle === HANDLE_START_FRAME;
    },
    [nodes],
  );
  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      const type = event.dataTransfer.getData('application/x-workflow-node-type');
      if (!type) return;
      event.preventDefault();
      addNode(type as WorkflowNodeType, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
    },
    [addNode, screenToFlowPosition],
  );
  const saveMeta = SAVE_META[saveState];
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
        <SheetContent side="bottom" size="md" className="md:hidden">
          <SheetHeader kicker="Library">
            <SheetTitle>Add a step</SheetTitle>
          </SheetHeader>
          <SheetBody className="pb-4">
            <NodePalette
              draggable={false}
              onPick={(type) => {
                addStep(type);
                setPaletteOpen(false);
              }}
            />
          </SheetBody>
        </SheetContent>
      </Sheet>

      <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-mosh-line bg-mosh-raised p-3 md:flex">
        <p className="mosh-kicker mb-2 mt-1 px-1 text-[9.5px] text-mosh-faint">Library</p>
        <NodePalette onPick={addStep} />
        <div className="mt-auto space-y-1.5 pt-4 text-[10.5px] font-medium leading-relaxed text-mosh-faint">
          <p>Drag an output onto empty canvas, or double-click anywhere to search nodes.</p>
          <p className="flex flex-wrap items-center gap-1.5 pt-1">
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>Z</Kbd>
            </KbdGroup>
            undo
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>D</Kbd>
            </KbdGroup>
            dup
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>↵</Kbd>
            </KbdGroup>
            run
          </p>
        </div>
      </aside>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-mosh-line bg-mosh-raised px-3 py-2">
          <Tip label="All workflows">
            <IconButton
              aria-label="All workflows"
              variant="ghost"
              size="sm"
              onClick={() => router.push('/app/workflow')}
            >
              <ArrowLeft />
            </IconButton>
          </Tip>

          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Workflow name"
            placeholder="Untitled workflow"
            size="sm"
            className="nodrag min-w-0 max-w-72 flex-1 rounded-full"
            inputClassName="font-extrabold"
          />

          <span className="hidden shrink-0 items-center gap-1.5 text-[10.5px] text-mosh-faint sm:flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${saveMeta.dotClass} ${saveMeta.pulse ? 'wf-pulse-dot' : ''}`}
            />
            {saveMeta.label}
          </span>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {estimate.total > 0 && (
              <Badge variant="pink" size="md" className="mr-1 hidden md:inline-flex">
                <Zap className="fill-current" />≈ {estimate.total} cr
              </Badge>
            )}

            <Tip label="Undo" shortcut={['⌘', 'Z']}>
              <IconButton aria-label="Undo" variant="ghost" size="sm" onClick={undo} disabled={!canUndo}>
                <Undo2 />
              </IconButton>
            </Tip>
            <Tip label="Redo" shortcut={['⇧', '⌘', 'Z']}>
              <IconButton aria-label="Redo" variant="ghost" size="sm" onClick={redo} disabled={!canRedo}>
                <Redo2 />
              </IconButton>
            </Tip>
            <Tip label="Fit view">
              <IconButton
                aria-label="Fit view"
                variant="ghost"
                size="sm"
                onClick={() =>
                  fitView({
                    padding: 0.2,
                    maxZoom: 1.16,
                    duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250,
                  })
                }
              >
                <Maximize2 />
              </IconButton>
            </Tip>

            {running ? (
              <Button size="sm" variant="secondary" onClick={cancel} className="ml-1">
                <Square className="fill-current" />
                Stop
              </Button>
            ) : (
              <Button size="sm" onClick={() => void run()} disabled={estimate.total === 0} className="ml-1">
                <Play className="fill-current" />
                Run
              </Button>
            )}
          </div>
        </div>

        {running && runProgress.total > 0 && (
          <Progress value={runProgress.done} max={runProgress.total} size="sm" className="shrink-0" />
        )}
        {running && runProgress.total > 0 && (
          <Badge
            variant="pink"
            size="md"
            className="pointer-events-none absolute left-1/2 top-[64px] z-40 -translate-x-1/2 shadow-mosh-pop"
          >
            Running {runProgress.done}/{runProgress.total}
          </Badge>
        )}

        <div
          ref={wrapperRef}
          className="flow-shell relative min-h-0 flex-1"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onDoubleClick={handleDoubleClick}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes('application/x-workflow-node-type')) {
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
            }
          }}
          onDrop={handleDrop}
        >
          <Button
            size="lg"
            onClick={() => setPaletteOpen(true)}
            className="absolute bottom-4 right-4 z-30 shadow-mosh-pop md:hidden"
          >
            <Plus />
            Add step
          </Button>

          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'radial-gradient(120% 90% at 50% 0%, transparent 55%, color-mix(in oklab, var(--mosh-ink) 32%, transparent) 100%)',
            }}
          />

          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultEdgeOptions={{ type: 'data' }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={handleConnectEnd}
            isValidConnection={isValidConnection}
            onPaneClick={() => setQuickAdd(null)}
            onMoveEnd={(_, nextViewport) => setViewport(nextViewport)}
            defaultViewport={viewport ?? undefined}
            fitView={!viewport}
            fitViewOptions={{ padding: 0.2, maxZoom: 1.04 }}
            minZoom={0.2}
            maxZoom={2.2}
            snapToGrid
            snapGrid={[8, 8]}
            deleteKeyCode={null}
            multiSelectionKeyCode="Shift"
            panActivationKeyCode="Space"
            selectionKeyCode={null}
            proOptions={{ hideAttribution: true }}
            connectionLineStyle={{
              stroke: 'var(--mosh-pink)',
              strokeWidth: 2,
              strokeDasharray: '5 5',
            }}
            style={{ backgroundColor: 'var(--mosh-ink)' }}
          >
            <Background variant={BackgroundVariant.Dots} gap={24} size={1.3} color="var(--mosh-line-strong)" />
            <Controls position="bottom-left" showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              position="bottom-right"
              className="flow-minimap"
              bgColor="var(--mosh-raised-2)"
              maskColor="color-mix(in oklab, var(--mosh-ink) 78%, transparent)"
              nodeColor={(node) =>
                MINIMAP_ACCENT[(node.type ?? 'note') as WorkflowNodeType] ?? 'var(--mosh-line-strong)'
              }
              nodeStrokeWidth={0}
              nodeBorderRadius={4}
            />
          </ReactFlow>

          {nodes.length === 0 && !quickAdd && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="pointer-events-auto flex w-[21rem] flex-col items-center gap-3 rounded-mosh-xl bg-mosh-raised-2 p-7 text-center shadow-mosh-sheet ring-1 ring-inset ring-mosh-raised-line">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-mosh-primary text-mosh-primary-fg">
                  <WorkflowIcon className="h-5 w-5" />
                </span>
                <p className="mosh-display text-[24px] leading-none text-mosh-fg">Build your pipeline</p>
                <p className="text-[12.5px] font-medium leading-relaxed text-mosh-muted">
                  Drag from the library, or double-click the canvas to search.
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => addStep('prompt')}>
                    <Type />
                    Prompt
                  </Button>
                  <Button size="sm" onClick={() => addStep('studioMode')}>
                    <UserFocus />
                    Studio mode
                  </Button>
                </div>
              </div>
            </div>
          )}

          {quickAdd && (
            <div
              className="absolute z-50 w-64 overflow-hidden rounded-mosh-lg bg-mosh-raised-2 shadow-mosh-float ring-1 ring-inset ring-mosh-line-strong"
              style={{ left: quickAdd.screen.x, top: quickAdd.screen.y }}
            >
              <div className="flex items-center justify-between border-b border-mosh-line px-3.5 pb-2 pt-3">
                <p className="mosh-kicker text-[9.5px] text-mosh-faint">
                  {quickAdd.sourceNodeId ? 'Connect to' : 'Add node'}
                </p>
                {quickAdd.sourceNodeId ? (
                  <span className="text-[9.5px] text-mosh-faint">wires automatically</span>
                ) : null}
              </div>
              <div className="max-h-64 overflow-y-auto p-2">
                <NodePalette onPick={handleQuickAddPick} filter={quickAddFilter} draggable={false} />
              </div>
            </div>
          )}
        </div>
      </div>

      <ImageLightbox
        state={lightbox ? { urls: lightbox.urls, index: lightbox.index } : null}
        onClose={() => setLightbox(null)}
        onNavigate={(index) => setLightbox(lightbox ? { urls: lightbox.urls, index } : null)}
      />
    </div>
  );
}
export function WorkflowCanvas({ workflowId }: { workflowId: string }) {
  return (
    <ReactFlowProvider>
      <CanvasInner workflowId={workflowId} />
    </ReactFlowProvider>
  );
}
