'use client';
import { Handle, Position } from '@xyflow/react';
import { cn } from '@/lib/utils';
import {
  HANDLE_IMAGE,
  HANDLE_PROMPT,
  HANDLE_START_FRAME,
  type WorkflowHandleType,
} from '@/components/workflows/lib/types';
const HANDLE_CLASS: Record<WorkflowHandleType, string> = {
  [HANDLE_PROMPT]: 'bg-mosh-paper ring-mosh-paper/35',
  [HANDLE_IMAGE]: 'bg-mosh-pink ring-mosh-pink/35',
  [HANDLE_START_FRAME]: 'bg-mosh-blush ring-mosh-blush/35',
};
const HANDLE_TEXT_CLASS: Record<WorkflowHandleType, string> = {
  [HANDLE_PROMPT]: 'text-mosh-paper/80',
  [HANDLE_IMAGE]: 'text-mosh-pink/80',
  [HANDLE_START_FRAME]: 'text-mosh-blush/80',
};
export function NodeHandle({
  kind,
  handleId,
  side,
  top,
  label,
}: {
  kind: 'source' | 'target';
  handleId: WorkflowHandleType;
  side: 'left' | 'right';
  top?: number;
  label?: string;
}) {
  return (
    <>
      <Handle
        type={kind}
        id={handleId}
        position={side === 'left' ? Position.Left : Position.Right}
        style={top !== undefined ? { top } : undefined}
        className={cn(
          'size-[13px] rounded-full border-[2.5px] border-mosh-ink shadow-[0_1px_5px_rgba(0,0,0,0.55)] ring-[3px] transition-[filter,box-shadow] duration-140 hover:brightness-110',
          HANDLE_CLASS[handleId],
        )}
      />
      {label && top !== undefined ? (
        <span
          className={cn(
            'nodrag nopan nowheel pointer-events-none absolute select-none text-[9px] font-extrabold uppercase tracking-[0.12em]',
            HANDLE_TEXT_CLASS[handleId],
          )}
          style={{ top: top - 7, [side === 'left' ? 'left' : 'right']: 14 }}
        >
          {label}
        </span>
      ) : null}
    </>
  );
}
