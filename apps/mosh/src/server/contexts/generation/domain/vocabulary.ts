export const SURFACES = [
  'studio',
  'inspiration',
  'ugc',
  'custom',
  'create',
  'json',
  'ultrareal',
  'workflow',
  'backoffice',
] as const;
export type Surface = (typeof SURFACES)[number];
export const RUN_ORIGINS = ['web', 'mobile', 'mcp', 'cli', 'admin', 'workflow', 'unknown'] as const;
export type RunOrigin = (typeof RUN_ORIGINS)[number];
export const RUN_STATUSES = ['queued', 'running', 'completed', 'failed', 'cancelled'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];
export const RUN_STAGES = ['planning', 'rendering', 'finalizing'] as const;
export type RunStage = (typeof RUN_STAGES)[number];
export const SLOT_STATUSES = [
  'pending',
  'rendering',
  'delivered',
  'failed',
  'blocked',
  'cancelled',
  'skipped',
  'lost',
] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];
export const FAILURE_CODES = [
  'provider_error',
  'planning_failed',
  'moderation_blocked',
  'timeout',
  'internal',
  'cancelled_by_admin',
] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];
export const ALLOWANCES = ['maison_regen'] as const;
export type Allowance = (typeof ALLOWANCES)[number];
export type PlanningShortfall = 'skip_and_refund' | 'fail_run';
export const PROVIDERS = ['poyo', 'kie', 'replicate', 'deepseek', 'openai', 'fal', 'wavespeed'] as const;
export type Provider = (typeof PROVIDERS)[number];
export const PROVIDER_CALL_STAGES = ['planning', 'render', 'moderation'] as const;
export type ProviderCallStage = (typeof PROVIDER_CALL_STAGES)[number];
export const PROVIDER_CALL_STATUSES = ['submitted', 'succeeded', 'failed', 'cancelled'] as const;
export type ProviderCallStatus = (typeof PROVIDER_CALL_STATUSES)[number];
