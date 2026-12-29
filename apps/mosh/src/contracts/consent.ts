export const AI_DATA_PROCESSING_CONSENT_VERSION = 'phottly-studio-v2';
export type AiDataProcessingConsentRole = 'moderation' | 'image' | 'video' | 'planning' | 'planningTextOnly';
export const AI_DATA_PROCESSING_CONSENT_ROSTER: {
  name: string;
  roles: AiDataProcessingConsentRole[];
}[] = [
  { name: 'Replicate', roles: ['planning'] },
  { name: 'fal', roles: ['image', 'video'] },
  { name: 'WaveSpeed', roles: ['image', 'video'] },
  { name: 'Kie.ai', roles: ['image', 'video'] },
  { name: 'PoYo.ai', roles: ['image', 'video', 'planning'] },
  { name: 'Google Gemini (via PoYo.ai or Replicate)', roles: ['image', 'planning'] },
  { name: 'DeepSeek', roles: ['planningTextOnly'] },
];
export const AI_DATA_PROCESSING_CONSENT_DATA_CATEGORIES = [
  'photos/images',
  'prompts',
  'style choices',
  'generation settings',
  'account user id for delivery and abuse prevention',
] as const;

export function hasCurrentAiConsent(record: { decision: string; version: string | null } | null) {
  return record?.decision === 'granted' && record.version === AI_DATA_PROCESSING_CONSENT_VERSION;
}
