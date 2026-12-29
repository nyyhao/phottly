import { z } from 'zod';
import { isoDateTime } from './common';
import { subscriptionSummaryResponse } from './billing';
import { roleSchema } from './identity';
const AUDIENCE_VALUES = ['unset', 'woman', 'man', 'couple'] as const;
export const audienceSchema = z.enum(AUDIENCE_VALUES);
const CONSENT_KINDS = ['terms', 'ai_data_processing'] as const;
export const consentKindSchema = z.enum(CONSENT_KINDS);
const LIVE_CONSENT_SOURCES = ['signup_checkbox', 'legal_consent_route', 'ai_consent_prompt'] as const;
export const consentSourceSchema = z.enum(LIVE_CONSENT_SOURCES);
const CONSENT_DECISIONS = ['granted', 'revoked', 'never_decided'] as const;
export const consentDecisionSchema = z.enum(CONSENT_DECISIONS);
const AGE_VERIFICATION_METHODS = ['birth_date', 'attestation', 'backfill'] as const;
export const ageVerificationMethodSchema = z.enum(AGE_VERIFICATION_METHODS);
const ASPECT_RATIOS = ['1:1', '3:4', '4:5', '9:16', '16:9'] as const;
export const aspectRatioSchema = z.enum(ASPECT_RATIOS);
const DELETION_OUTCOMES = ['pending', 'erased', 'erased_with_retention', 'failed'] as const;
export const deletionOutcomeSchema = z.enum(DELETION_OUTCOMES);
const RETAINED_CATEGORIES = ['moderation_evidence', 'suspension_record', 'ban_evasion_identifiers'] as const;
export const retainedCategorySchema = z.enum(RETAINED_CATEGORIES);
export const patchProfileRequest = z
  .object({ audience: audienceSchema.optional(), completeOnboarding: z.literal(true).optional() })
  .refine((value) => value.audience !== undefined || value.completeOnboarding !== undefined, {
    message: 'Send at least one of "audience" or "completeOnboarding".',
  });
export type PatchProfileRequest = z.infer<typeof patchProfileRequest>;
export const profileResponse = z.object({
  audience: audienceSchema,
  audienceSetAt: isoDateTime.nullable(),
  onboarded: z.boolean(),
  onboardedAt: isoDateTime.nullable(),
});
export type ProfileResponse = z.infer<typeof profileResponse>;
export const consentSummaryResponse = z.object({
  decision: consentDecisionSchema,
  version: z.string().nullable(),
  providers: z.array(z.string()),
  dataCategories: z.array(z.string()),
  decidedAt: isoDateTime.nullable(),
});
export const consentsResponse = z.object({
  terms: consentSummaryResponse,
  ai_data_processing: consentSummaryResponse,
});
export type ConsentsResponse = z.infer<typeof consentsResponse>;
export const consentDecisionRequest = z.discriminatedUnion('decision', [
  z.object({
    decision: z.literal('granted'),
    kind: consentKindSchema,
    version: z.string().nullable(),
    providers: z.array(z.string()),
    dataCategories: z.array(z.string()),
    source: consentSourceSchema,
  }),
  z.object({ decision: z.literal('revoked'), kind: consentKindSchema, source: consentSourceSchema }),
]);
export type ConsentDecisionRequest = z.infer<typeof consentDecisionRequest>;
export const consentRecordResponse = z.object({
  id: z.uuid(),
  kind: consentKindSchema,
  decision: z.enum(['granted', 'revoked']),
  version: z.string().nullable(),
  providers: z.array(z.string()),
  dataCategories: z.array(z.string()),
  source: z.string(),
  decidedAt: isoDateTime,
});
export type ConsentRecordResponse = z.infer<typeof consentRecordResponse>;
export const verifyAgeRequest = z.union([
  z.object({ birthDate: z.string() }),
  z.object({ attest: z.literal(true) }),
]);
export type VerifyAgeRequest = z.infer<typeof verifyAgeRequest>;
export const ageVerificationResponse = z.object({
  method: ageVerificationMethodSchema,
  birthDateOnFile: z.boolean(),
  verifiedAt: isoDateTime,
});
export type AgeVerificationResponse = z.infer<typeof ageVerificationResponse>;
export const preferencesResponse = z.object({
  emailGenerationComplete: z.boolean(),
  productUpdates: z.boolean(),
  saveUploadedSelfies: z.boolean(),
  defaultAspectRatio: aspectRatioSchema,
  haptics: z.boolean(),
  reduceMotion: z.boolean(),
  hideFailedGenerations: z.boolean(),
  studioTourSeenAt: isoDateTime.nullable(),
});
export type PreferencesResponse = z.infer<typeof preferencesResponse>;
export const updatePreferencesRequest = z.object({
  emailGenerationComplete: z.boolean().optional(),
  productUpdates: z.boolean().optional(),
  saveUploadedSelfies: z.boolean().optional(),
  defaultAspectRatio: aspectRatioSchema.optional(),
  haptics: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  hideFailedGenerations: z.boolean().optional(),
  studioTourSeenAt: isoDateTime.nullable().optional(),
});
export type UpdatePreferencesRequest = z.infer<typeof updatePreferencesRequest>;
export const accountDataExportResponse = z.object({
  exportedAt: isoDateTime,
  userId: z.uuid(),
  accounts: z.object({
    profile: z
      .object({
        audience: audienceSchema,
        audienceSetAt: isoDateTime.nullable(),
        onboardedAt: isoDateTime.nullable(),
      })
      .nullable(),
    consents: z.array(
      z.object({
        id: z.uuid(),
        kind: consentKindSchema,
        decision: z.enum(['granted', 'revoked']),
        version: z.string().nullable(),
        providers: z.array(z.string()),
        dataCategories: z.array(z.string()),
        source: z.string(),
        decidedAt: isoDateTime,
      }),
    ),
    ageVerification: z
      .object({ method: ageVerificationMethodSchema, birthDateOnFile: z.boolean(), verifiedAt: isoDateTime })
      .nullable(),
    preferences: preferencesResponse.extend({ updatedAt: isoDateTime.nullable() }),
    teaser: z.object({ claimedAt: isoDateTime, runId: z.uuid().nullable() }).nullable(),
  }),
  other: z.record(z.string(), z.unknown()),
});
export type AccountDataExportResponse = z.infer<typeof accountDataExportResponse>;
export const requestDeletionResponse = z.object({
  outcome: deletionOutcomeSchema,
  retainedCategories: z.array(retainedCategorySchema),
});
export type RequestDeletionResponse = z.infer<typeof requestDeletionResponse>;
export const accountAgeSummaryResponse = z.object({
  method: ageVerificationMethodSchema.nullable(),
  birthDateOnFile: z.boolean(),
  verifiedAt: isoDateTime.nullable(),
  meetsMinimumAge: z.boolean(),
});
export const teaserSummaryResponse = z.object({
  claimed: z.boolean(),
  claimedAt: isoDateTime.nullable(),
  runId: z.uuid().nullable(),
});
export const accountSummaryResponse = z.object({
  userId: z.uuid(),
  audience: audienceSchema,
  audienceSetAt: isoDateTime.nullable(),
  onboarded: z.boolean(),
  onboardedAt: isoDateTime.nullable(),
  consents: consentsResponse,
  age: accountAgeSummaryResponse,
  preferences: preferencesResponse,
  teaser: teaserSummaryResponse,
});
export type AccountSummaryResponse = z.infer<typeof accountSummaryResponse>;
export const meResponse = accountSummaryResponse.extend({
  email: z.string().nullable(),
  displayName: z.string(),
  registeredAt: isoDateTime,
  role: roleSchema,
  gates: z.object({ aiConsent: z.boolean(), age: z.boolean() }),
  subscription: subscriptionSummaryResponse,
  creditsBalance: z.number(),
});
export type MeResponse = z.infer<typeof meResponse>;
