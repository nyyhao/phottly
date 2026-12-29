export const WORKFLOW_NODE_KINDS = ['prompt', 'image_input', 'generation'] as const;
export type WorkflowNodeKind = (typeof WORKFLOW_NODE_KINDS)[number];
export const WORKFLOW_SOCKET_KINDS = ['text', 'image'] as const;
export type WorkflowSocketKind = (typeof WORKFLOW_SOCKET_KINDS)[number];
export const WORKFLOW_OUTPUT_KINDS = ['image', 'video'] as const;
export type WorkflowOutputKind = (typeof WORKFLOW_OUTPUT_KINDS)[number];
export const WORKFLOW_RUN_STATUSES = ['running', 'completed', 'failed', 'cancelled'] as const;
export type WorkflowRunStatus = (typeof WORKFLOW_RUN_STATUSES)[number];
export const WORKFLOW_NODE_RUN_STATUSES = [
  'waiting',
  'running',
  'completed',
  'failed',
  'skipped',
  'cancelled',
] as const;
export type WorkflowNodeRunStatus = (typeof WORKFLOW_NODE_RUN_STATUSES)[number];
