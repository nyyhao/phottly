import {
  AI_DATA_PROCESSING_CONSENT_DATA_CATEGORIES,
  AI_DATA_PROCESSING_CONSENT_ROSTER,
  AI_DATA_PROCESSING_CONSENT_VERSION,
  type AiDataProcessingConsentRole,
} from '@/contracts/consent';
export { AI_DATA_PROCESSING_CONSENT_VERSION, AI_DATA_PROCESSING_CONSENT_DATA_CATEGORIES };
const CONSENT_ROLE_LABELS: Record<AiDataProcessingConsentRole, string> = {
  moderation: 'safety moderation',
  image: 'image generation',
  video: 'video generation',
  planning: 'scene planning',
  planningTextOnly: 'text-only scene planning, no images',
};
export const AI_DATA_PROCESSING_CONSENT_PROVIDERS = AI_DATA_PROCESSING_CONSENT_ROSTER.map(
  (provider) => `${provider.name} — ${provider.roles.map((role) => CONSENT_ROLE_LABELS[role]).join(', ')}`,
);
export const AI_DATA_PROCESSING_PROVIDER_NAMES = `${AI_DATA_PROCESSING_CONSENT_ROSTER.map((p) => p.name)
  .slice(0, -1)
  .join(', ')}, and ${AI_DATA_PROCESSING_CONSENT_ROSTER[AI_DATA_PROCESSING_CONSENT_ROSTER.length - 1]!.name}`;
