import type { Logger } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { ModePlanner, ModeRenderer } from '../../application/ports';
import type { ImageModelKey, VideoModelKey } from '../../domain/models/model-keys';
import type { StartableModeKey } from '../../domain/modes/mode-keys';
import type { ImageModel, VideoModel } from '../providers/contracts';
import type { DownloadedOutput } from '../providers/output-download';
import type { TextModels } from '../providers/text';
export type RecentPlan = {
  readonly title: string | null;
  readonly plan: Readonly<Record<string, unknown>> | null;
};
export type ModeAdapterDeps = {
  readonly textModels: TextModels;
  readonly imageModels: Readonly<Record<ImageModelKey, ImageModel>>;
  readonly videoModels: Readonly<Record<VideoModelKey, VideoModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
  readonly recentPlans: (ownerId: UserId, mode: StartableModeKey, limit: number) => Promise<readonly RecentPlan[]>;
  readonly logger?: Logger;
};
export type ModeAdapterPair = {
  readonly planner: ModePlanner | null;
  readonly renderer: ModeRenderer;
};
