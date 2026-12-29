export type StudioAsset = {
  id: string;
  kind: 'avatar' | 'product' | 'photoshoot_frame' | 'video' | 'persona_ref' | 'persona_angle';
  name: string | null;
  contentType: string;
  sizeBytes: number;
  retention: 'permanent' | 'one_year';
  expiresAt: string | null;
  sourceGenerationId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  url: string;
};
export type PhotoshootFrame = {
  id: string;
  url: string;
  contentType: string;
  expiresAt?: string | null;
};
export type CaptionItem = {
  frameAssetId: string | null;
  frameIndex: number;
  text: string;
  xPct: number;
  yPct: number;
  fontSizePx: number;
  color: string;
  outlineColor: string;
  outlineWidth: number;
};
export type Photoshoot = {
  id: string;
  title: string | null;
  personaAssetId: string | null;
  productAssetId: string | null;
  frameCount: number;
  frameAssetIds: string[];
  frames: PhotoshootFrame[];
  customCaptions: CaptionItem[];
  sourceGenerationId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  generationStatus?: 'pending' | 'processing' | 'success' | 'failed' | null;
};
export type GenerationStatus = 'pending' | 'processing' | 'success' | 'failed' | null;
export type ConversationSubject = {
  id: string;
  kind: 'avatar' | 'template';
  latestAt: string;
};
export type ConversationsPayload = {
  subjects?: ConversationSubject[];
  personas?: StudioAsset[];
  error?: string;
};
export type SubjectTimelinePaging = {
  initialLoaded: boolean;
  loading: boolean;
  photoshootsHasMore: boolean;
  photoshootsNextCursor: string | null;
  photoshootsNextCursorId: string | null;
  videosHasMore: boolean;
  videosNextCursor: string | null;
  videosNextCursorId: string | null;
};
export type StudioToast = {
  id: number;
  title: string;
  message: string;
  intent: 'policy-block' | 'account-block' | 'error';
  durationMs?: number;
};
