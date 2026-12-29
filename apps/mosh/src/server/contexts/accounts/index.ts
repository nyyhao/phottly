export { makeAssertMayGenerate, type AssertMayGenerateDeps } from './application/assert-may-generate';
export { makeAssertMayUploadFaces, type AssertMayUploadFacesDeps } from './application/assert-may-upload-faces';
export { makeClaimTeaser, type ClaimTeaserDeps } from './application/claim-teaser';
export { makeCompleteOnboarding, type CompleteOnboardingDeps } from './application/complete-onboarding';
export { makeCountAccounts, type CountAccountsDeps } from './application/count-accounts';
export { accountsErrors } from './application/errors';
export { makeEnsureAccount, type EnsureAccountDeps } from './application/ensure-account';
export {
  makeExportAccountData,
  type AccountDataExport,
  type ExportAccountDataDeps,
} from './application/export-account-data';
export {
  makeGetAccountSummary,
  type AccountAgeSummary,
  type AccountConsentSummary,
  type AccountSummary,
  type AccountTeaserSummary,
  type GetAccountSummaryDeps,
} from './application/get-account-summary';
export type {
  AccountDataContributor,
  AccountErasure,
  AccountErasureResult,
  AgeVerificationRecord,
  AgeVerificationRepository,
  ConsentRepository,
  DeletionRequestCompletion,
  DeletionRequestRecord,
  DeletionRequestRepository,
  PreferencesRecord,
  PreferencesRepository,
  ProfileRecord,
  ProfileRepository,
  TeaserClaimRecord,
  TeaserClaimRepository,
} from './application/ports';
export { makeListAccounts, type ListAccountsDeps, type ListAccountsQuery } from './application/list-accounts';
export {
  makeRecordConsent,
  type RecordConsentCommand,
  type RecordConsentDeps,
} from './application/record-consent';
export {
  makeRequestAccountDeletion,
  type RequestAccountDeletionCommand,
  type RequestAccountDeletionDeps,
  type RequestAccountDeletionResult,
} from './application/request-account-deletion';
export { makeReleaseTeaser, type ReleaseTeaserDeps } from './application/release-teaser';
export {
  makeRevokeConsent,
  type RevokeConsentCommand,
  type RevokeConsentDeps,
} from './application/revoke-consent';
export { makeSetAudience, type SetAudienceCommand, type SetAudienceDeps } from './application/set-audience';
export {
  makeUpdatePreferences,
  type UpdatePreferencesCommand,
  type UpdatePreferencesDeps,
} from './application/update-preferences';
export { makeVerifyAge, type VerifyAgeCommand, type VerifyAgeDeps } from './application/verify-age';
export { birthDateAlreadySet, consentSourceReserved, invalidBirthDate } from './domain/errors';
export type { ConsentRecord } from './domain/consent';
export { DEFAULT_PREFERENCES, type Preferences } from './domain/preferences';
export {
  ACCOUNT_GUARDS,
  AGE_VERIFICATION_METHODS,
  ASPECT_RATIOS,
  AUDIENCE_VALUES,
  CONSENT_DECISIONS,
  CONSENT_KINDS,
  CONSENT_SOURCES,
  DELETION_OUTCOMES,
  RETAINED_CATEGORIES,
  type AccountGuard,
  type AgeVerificationMethod,
  type Audience,
  type ConsentDecision,
  type ConsentKind,
  type ConsentSource,
  type DeletionOutcome,
  type RetainedCategory,
} from './domain/vocabulary';
