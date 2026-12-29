'use client';
import { type NodeProps } from '@xyflow/react';
import { StickyNote } from '@/components/mosh/icons';
import { Textarea } from '@/components/mosh/textarea';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import type { WorkflowNode } from '@/components/workflows/lib/types';
import { NodeShell } from './NodeShell';
export function NoteNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="note"
      status={data.status}
      selected={selected}
      icon={StickyNote}
    >
      <Textarea
        value={typeof data.text === 'string' ? data.text : ''}
        onChange={(event) => updateNodeData(id, { text: event.target.value })}
        placeholder="Notes for this workflow"
        aria-label="Note text"
        minRows={3}
        maxRows={8}
        maxLength={2000}
        size="sm"
        className="nodrag"
        textareaClassName="italic"
      />
    </NodeShell>
  );
}
