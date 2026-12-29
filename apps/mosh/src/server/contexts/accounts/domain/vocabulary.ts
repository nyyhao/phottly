export const AUDIENCE_VALUES = ['unset', 'woman', 'man', 'couple'] as const;
export type Audience = (typeof AUDIENCE_VALUES)[number];
export const CONSENT_KINDS = ['terms', 'ai_data_processing'] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];
export const CONSENT_DECISIONS = ['granted', 'revoked'] as const;
export type ConsentDecision = (typeof CONSENT_DECISIONS)[number];
export const CONSENT_SOURCES = [
  'signup_checkbox',
  'legal_consent_route',
  'ai_consent_prompt',
  'backfill',
] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];
export const AGE_VERIFICATION_METHODS = ['birth_date', 'attestation', 'backfill'] as const;
export type AgeVerificationMethod = (typeof AGE_VERIFICATION_METHODS)[number];
export const ASPECT_RATIOS = ['1:1', '3:4', '4:5', '9:16', '16:9'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export const DELETION_OUTCOMES = ['pending', 'erased', 'erased_with_retention', 'failed'] as const;
export type DeletionOutcome = (typeof DELETION_OUTCOMES)[number];
export const RETAINED_CATEGORIES = [
  'moderation_evidence',
  'suspension_record',
  'ban_evasion_identifiers',
] as const;
export type RetainedCategory = (typeof RETAINED_CATEGORIES)[number];
export const ACCOUNT_GUARDS = ['ai_consent', 'age'] as const;
export type AccountGuard = (typeof ACCOUNT_GUARDS)[number];
