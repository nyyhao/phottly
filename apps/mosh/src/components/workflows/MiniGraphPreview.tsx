'use client';
import { useMemo } from 'react';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  HANDLE_START_FRAME,
  type WorkflowGraph,
  type WorkflowHandleType,
  type WorkflowNodeType,
} from '@/components/workflows/lib/types';
const CHIP_W = 46;
const CHIP_H = 20;
const NODE_ACCENT_VAR: Record<WorkflowNodeType, string> = {
  prompt: 'var(--mosh-paper)',
  imageInput: 'var(--mosh-blush)',
  imageGenerate: 'var(--mosh-pink)',
  videoGenerate: 'var(--mosh-pink-hi)',
  studioMode: 'var(--mosh-pink)',
  note: 'color-mix(in oklab, var(--mosh-paper) 40%, transparent)',
};
const HANDLE_VAR: Record<WorkflowHandleType, string> = {
  [HANDLE_PROMPT]: 'var(--mosh-paper)',
  [HANDLE_IMAGE]: 'var(--mosh-pink)',
  [HANDLE_START_FRAME]: 'var(--mosh-blush)',
};
const CANVAS_BG = 'var(--mosh-ink-2)';
const DOT_FILL = 'var(--mosh-ink-4)';
const CHIP_FILL = 'var(--mosh-ink-3)';
const CHIP_STROKE = 'color-mix(in oklab, var(--mosh-paper) 10%, transparent)';
const BAR_STRONG = 'color-mix(in oklab, var(--mosh-white) 16%, transparent)';
const BAR_SOFT = 'color-mix(in oklab, var(--mosh-white) 8%, transparent)';
export function MiniGraphPreview({
  graph,
  height = 108,
}: {
  graph: Pick<WorkflowGraph, 'nodes' | 'edges'>;
  height?: number;
}) {
  const layout = useMemo(() => {
    const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
    const edges = Array.isArray(graph.edges) ? graph.edges : [];
    if (nodes.length === 0) return null;
    const xs = nodes.map((node) => node.position.x);
    const ys = nodes.map((node) => node.position.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const spanX = Math.max(...xs) - minX || 1;
    const spanY = Math.max(...ys) - minY || 1;
    const width = 240;
    const padX = CHIP_W / 2 + 10;
    const padY = 14;
    const innerW = width - padX * 2 - CHIP_W;
    const innerH = height - padY * 2 - CHIP_H;
    const scaleX = Math.min(1, innerW / spanX);
    const scaleY = Math.min(1, innerH / spanY);
    const placed = new Map(
      nodes.map((node) => [
        node.id,
        {
          x: padX + (spanX === 1 ? (width - CHIP_W - padX * 2) / 2 : (node.position.x - minX) * scaleX),
          y: padY + (spanY === 1 ? (height - CHIP_H - padY * 2) / 2 : (node.position.y - minY) * scaleY),
          type: (node.type ?? 'note') as WorkflowNodeType,
        },
      ]),
    );
    const paths = edges.flatMap((edge) => {
      const from = placed.get(edge.source);
      const to = placed.get(edge.target);
      if (!from || !to) return [];
      const x1 = from.x + CHIP_W;
      const y1 = from.y + CHIP_H / 2;
      const x2 = to.x;
      const y2 = to.y + CHIP_H / 2;
      const mid = (x1 + x2) / 2;
      return [
        {
          d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`,
          color:
            HANDLE_VAR[(edge.sourceHandle ?? HANDLE_IMAGE) as WorkflowHandleType] ?? 'var(--mosh-line-strong)',
        },
      ];
    });
    return { width, chips: [...placed.values()], paths };
  }, [graph, height]);
  if (!layout) {
    return (
      <div
        className="flex items-center justify-center rounded-[14px]"
        style={{ height, backgroundColor: CANVAS_BG }}
      >
        <span className="mosh-pen -rotate-2 text-[15px] text-mosh-paper/35">blank canvas</span>
      </div>
    );
  }
  return (
    <svg
      viewBox={`0 0 ${layout.width} ${height}`}
      className="w-full rounded-[14px]"
      style={{ backgroundColor: CANVAS_BG }}
      role="img"
      aria-label="Workflow preview"
    >
      <defs>
        <pattern id="wf-dots" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.8" fill={DOT_FILL} />
        </pattern>
      </defs>
      <rect width={layout.width} height={height} fill="url(#wf-dots)" />

      {layout.paths.map((path, index) => (
        <path key={index} d={path.d} fill="none" stroke={path.color} strokeWidth={1.6} strokeOpacity={0.7} />
      ))}

      {layout.chips.map((chip, index) => (
        <g key={index}>
          <rect
            x={chip.x}
            y={chip.y}
            width={CHIP_W}
            height={CHIP_H}
            rx={10}
            fill={CHIP_FILL}
            stroke={CHIP_STROKE}
          />
          <rect
            x={chip.x + 5}
            y={chip.y + CHIP_H / 2 - 2.5}
            width={5}
            height={5}
            rx={2.5}
            fill={NODE_ACCENT_VAR[chip.type]}
          />
          <rect x={chip.x + 14} y={chip.y + CHIP_H / 2 - 4.5} width={24} height={3} rx={1.5} fill={BAR_STRONG} />
          <rect x={chip.x + 14} y={chip.y + CHIP_H / 2 + 1} width={15} height={3} rx={1.5} fill={BAR_SOFT} />
        </g>
      ))}
    </svg>
  );
}
