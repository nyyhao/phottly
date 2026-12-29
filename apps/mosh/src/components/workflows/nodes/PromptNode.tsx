'use client';
import { type NodeProps } from '@xyflow/react';
import { Type } from '@/components/mosh/icons';
import { Textarea } from '@/components/mosh/textarea';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { HANDLE_PROMPT, type WorkflowNode } from '@/components/workflows/lib/types';
import { NodeHandle } from './NodeHandle';
import { NodeShell } from './NodeShell';
export function PromptNode({ id, data, selected }: NodeProps<WorkflowNode>) {
  const updateNodeData = useWorkflowStore((state) => state.updateNodeData);
  return (
    <NodeShell
      nodeId={id}
      label={data.label}
      nodeType="prompt"
      status={data.status}
      selected={selected}
      icon={Type}
    >
      <Textarea
        value={typeof data.text === 'string' ? data.text : ''}
        onChange={(event) => updateNodeData(id, { text: event.target.value })}
        placeholder="Write the prompt"
        aria-label="Prompt text"
        spellCheck={false}
        minRows={4}
        maxRows={10}
        maxLength={4000}
        size="sm"
        className="nodrag"
      />
      <NodeHandle kind="source" handleId={HANDLE_PROMPT} side="right" label="Prompt" />
    </NodeShell>
  );
}
