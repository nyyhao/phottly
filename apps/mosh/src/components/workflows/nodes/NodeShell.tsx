'use client';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Check } from '@/components/mosh/icons';
import { Badge, type BadgeProps } from '@/components/mosh/badge';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { STATUS_META } from '@/components/workflows/lib/theme';
import type { WorkflowNodeStatus, WorkflowNodeType } from '@/components/workflows/lib/types';
const NODE_HEADER_H = 38;
const ACCENT_CLASS: Record<WorkflowNodeType, string> = {
  prompt: 'bg-mosh-paper/15 text-mosh-paper',
  imageInput: 'bg-mosh-blush/15 text-mosh-blush',
  imageGenerate: 'bg-mosh-pink/18 text-mosh-pink',
  videoGenerate: 'bg-mosh-pink-hi/18 text-mosh-pink-hi',
  studioMode: 'bg-mosh-pink/18 text-mosh-pink',
  note: 'bg-mosh-fg/10 text-mosh-faint',
};
const STATUS_BADGE_VARIANT: Record<WorkflowNodeStatus, BadgeProps['variant']> = {
  idle: 'soft',
  queued: 'soft',
  running: 'pink',
  done: 'soft',
  error: 'danger',
  skipped: 'soft',
};
export function NodeShell({
  nodeId,
  label,
  nodeType,
  status,
  selected,
  creditCost,
  icon: Icon,
  wide = false,
  children,
}: {
  nodeId: string;
  label: string;
  nodeType: WorkflowNodeType;
  status: WorkflowNodeStatus;
  selected?: boolean;
  creditCost?: number;
  icon: ComponentType<{
    className?: string;
    strokeWidth?: number;
  }>;
  wide?: boolean;
  children: ReactNode;
}) {
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label);
  const meta = STATUS_META[status];
  return (
    <div
      data-slot="workflow-node"
      data-status={status}
      className={cn(
        wide ? 'w-72' : 'w-60',
        'rounded-mosh-lg bg-mosh-raised ring-1 ring-inset transition-shadow duration-220',
        selected ? 'ring-2 ring-mosh-primary shadow-mosh-glow' : 'ring-mosh-raised-line shadow-mosh-pop',
        status === 'running' && 'wf-node-running',
        meta.dim && 'opacity-[0.55]',
      )}
    >
      <div
        className={cn(
          'flex items-center gap-2 rounded-t-mosh-lg border-b border-mosh-line px-2.5',
          status === 'running' && 'bg-gradient-to-b from-mosh-pink/14 to-transparent',
        )}
        style={{ height: NODE_HEADER_H }}
      >
        <span
          className={cn(
            'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full',
            ACCENT_CLASS[nodeType],
          )}
        >
          <Icon className="h-3 w-3" />
        </span>

        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              setEditing(false);
              const trimmed = draft.trim();
              if (trimmed) updateNodeData(nodeId, { label: trimmed });
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
              if (event.key === 'Escape') {
                setDraft(label);
                setEditing(false);
              }
              event.stopPropagation();
            }}
            aria-label="Node name"
            className="nodrag mosh-focus-inset min-w-0 flex-1 rounded-[6px] bg-transparent text-[12.5px] font-bold text-mosh-fg outline-none"
          />
        ) : (
          <p
            className="min-w-0 flex-1 cursor-text truncate text-[12.5px] font-bold text-mosh-fg"
            onDoubleClick={() => {
              setDraft(label);
              setEditing(true);
            }}
            title="Double-click to rename"
          >
            {label}
          </p>
        )}

        {typeof creditCost === 'number' && creditCost > 0 ? (
          <Badge variant="pink" size="sm" className="shrink-0">
            {creditCost} cr
          </Badge>
        ) : null}

        {status === 'done' ? (
          <Badge variant="soft" size="sm" className="shrink-0">
            <Check />
            Done
          </Badge>
        ) : meta.label ? (
          <Badge
            variant={STATUS_BADGE_VARIANT[status]}
            size="sm"
            dot={status === 'running' ? 'live' : true}
            className="shrink-0"
          >
            {meta.label}
          </Badge>
        ) : null}
      </div>

      <div className="relative p-3">{children}</div>
    </div>
  );
}
