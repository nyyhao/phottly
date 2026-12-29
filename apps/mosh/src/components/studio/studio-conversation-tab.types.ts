import type { PhotoshootPartialSummary } from './studio.utils';
export type ConversationComposerMode =
  'photoshoot' | 'wall_text' | 'variations' | 'edit' | 'custom' | 'inspiration' | 'video';
export type CustomRenderModel = import('@/server/contexts/generation/domain/models/model-keys').ImageModelKey;
export type TimelineItem = {
  id: string;
  type: 'photoshoot' | 'hook' | 'wall_text' | 'custom' | 'video' | 'avatar';
  status: 'pending' | 'processing' | 'success' | 'failed';
  title: string;
  createdAt: string;
  urls: string[];
  posterUrls?: (string | null)[];
  assetIds?: (string | null)[];
  skeletonCount: number;
  partialSummary?: PhotoshootPartialSummary | null;
  sourceGenerationId?: string | null;
  recordId?: string | null;
};
export type TimelineGroup = {
  id: string;
  label: string;
  sublabel: string;
  items: TimelineItem[];
};
export type ConversationTimelineTypeFilter = 'feed' | 'hook' | 'selfie' | 'video' | 'avatar';
