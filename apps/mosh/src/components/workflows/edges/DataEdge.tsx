'use client';
import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  HANDLE_START_FRAME,
  type WorkflowHandleType,
} from '@/components/workflows/lib/types';
const HANDLE_VAR: Record<WorkflowHandleType, string> = {
  [HANDLE_PROMPT]: 'var(--mosh-paper)',
  [HANDLE_IMAGE]: 'var(--mosh-pink)',
  [HANDLE_START_FRAME]: 'var(--mosh-blush)',
};
export function DataEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  sourceHandleId,
  target,
  selected,
}: EdgeProps) {
  const running = useWorkflowStore(
    (state) =>
      state.running && !!target && state.nodes.find((node) => node.id === target)?.data.status === 'running',
  );
  const color = HANDLE_VAR[(sourceHandleId ?? '') as WorkflowHandleType] ?? 'var(--mosh-line-strong)';
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.42,
  });
  return (
    <g>
      {running && (
        <path d={path} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" opacity={0.14} />
      )}
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: selected ? 'var(--mosh-fg)' : color,
          strokeWidth: selected || running ? 2.25 : 1.6,
          opacity: running || selected ? 1 : 0.62,
        }}
        className={running ? 'wf-edge-running' : undefined}
      />
    </g>
  );
}
