export const MODERATION_SOURCES = ['prompt', 'upload', 'output', 'admin'] as const;
export type ModerationSource = (typeof MODERATION_SOURCES)[number];
export const MODERATION_CATEGORIES = [
  'high-risk-term',
  'restricted-subject',
  'host-policy',
  'spam',
  'admin_action',
] as const;
export type ModerationCategory = (typeof MODERATION_CATEGORIES)[number];
export const CLASSIFIER_CATEGORIES = MODERATION_CATEGORIES.filter(
  (category) => category !== 'admin_action',
) as readonly Exclude<ModerationCategory, 'admin_action'>[];
export type ClassifierCategory = (typeof CLASSIFIER_CATEGORIES)[number];
export const ZERO_TOLERANCE_CATEGORIES = ['restricted-subject'] as const satisfies readonly ClassifierCategory[];
export const MODERATION_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type ModerationSeverity = (typeof MODERATION_SEVERITIES)[number];
export const MODERATION_ACTIONS = [
  'blocked',
  'flagged',
  'suspended',
  'unsuspended',
  'exempted',
  'unexempted',
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];
export const SUSPENSION_KINDS = ['temporary', 'permanent'] as const;
export type SuspensionKind = (typeof SUSPENSION_KINDS)[number];
export const IDENTITY_KINDS = ['email', 'fingerprint'] as const;
export type IdentityKind = (typeof IDENTITY_KINDS)[number];
export const HOLD_BASES = ['legal_claims', 'legal_obligation', 'safety', 'ban_evasion'] as const;
export type HoldBasis = (typeof HOLD_BASES)[number];
export const REPORT_REASONS = ['bad-anatomy', 'nonsense', 'wrong-result', 'artifacts', 'unsafe', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_STATUSES = ['pending', 'upheld', 'rejected'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REMOVAL_REASONS = [
  'intimate_imagery',
  'impersonation',
  'minor',
  'copyright',
  'privacy',
  'other',
] as const;
export type RemovalReason = (typeof REMOVAL_REASONS)[number];
export const REMOVAL_RELATIONSHIPS = [
  'self',
  'representative',
  'parent_or_guardian',
  'rights_holder',
  'other',
] as const;
export type RemovalRelationship = (typeof REMOVAL_RELATIONSHIPS)[number];
export const REMOVAL_REQUEST_STATUSES = ['open', 'actioned', 'rejected'] as const;
export type RemovalRequestStatus = (typeof REMOVAL_REQUEST_STATUSES)[number];
export const URGENT_REMOVAL_REASONS = ['intimate_imagery', 'minor'] as const satisfies readonly RemovalReason[];
export const UPLOAD_PURPOSES = [
  'face',
  'reference',
  'product',
  'inspiration',
  'workflow_input',
  'output',
] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];
