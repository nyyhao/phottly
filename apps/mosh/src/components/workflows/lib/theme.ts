import type { WorkflowNodeStatus } from './types';
export const STATUS_META: Record<
  WorkflowNodeStatus,
  {
    label?: string;
    color: string;
    pulse?: boolean;
    dim?: boolean;
  }
> = {
  idle: { color: 'var(--app-border-strong)' },
  queued: { label: 'Queued', color: 'var(--app-muted)' },
  running: { label: 'Running', color: 'var(--app-accent)', pulse: true },
  done: { label: 'Done', color: '#fff5fa' },
  error: { label: 'Failed', color: '#ff4d5e' },
  skipped: { label: 'Skipped', color: 'var(--app-faint)', dim: true },
};
