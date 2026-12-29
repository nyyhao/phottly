import type { AssetId, RunId } from '@/server/kernel/domain/brand';
export type RunFinishedPushEvent = {
  readonly type: 'run_finished';
  readonly runId: RunId;
  readonly outcome: 'completed' | 'failed';
  readonly firstAssetId: AssetId | null;
};
export type PushEvent = RunFinishedPushEvent;
