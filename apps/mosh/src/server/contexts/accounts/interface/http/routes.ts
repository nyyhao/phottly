import {
  consentDecisionRequest,
  patchProfileRequest,
  updatePreferencesRequest,
  verifyAgeRequest,
  type AccountDataExportResponse,
  type AccountSummaryResponse,
  type ConsentRecordResponse,
  type ConsentsResponse,
  type PreferencesResponse,
  type ProfileResponse,
  type RequestDeletionResponse,
  type AgeVerificationResponse,
  type UpdatePreferencesRequest,
} from '@/contracts/accounts';
import type { Actor } from '@/server/kernel/application/ports';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { AccountDataExport } from '../../application/export-account-data';
import type { AccountConsentSummary, AccountSummary } from '../../application/get-account-summary';
import type { AgeVerificationRecord } from '../../application/ports';
import type { RecordConsentCommand } from '../../application/record-consent';
import type { RequestAccountDeletionResult } from '../../application/request-account-deletion';
import type { RevokeConsentCommand } from '../../application/revoke-consent';
import type { SetAudienceCommand } from '../../application/set-audience';
import type { UpdatePreferencesCommand } from '../../application/update-preferences';
import type { VerifyAgeCommand } from '../../application/verify-age';
import type { ConsentRecord } from '../../domain/consent';
import type { Preferences } from '../../domain/preferences';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type AccountsRouteUseCases = {
  readonly getAccountSummary: (actor: Actor) => Promise<AccountSummary>;
  readonly setAudience: (actor: Actor, command: SetAudienceCommand) => Promise<void>;
  readonly completeOnboarding: (actor: Actor) => Promise<Date>;
  readonly recordConsent: (actor: Actor, command: RecordConsentCommand) => Promise<ConsentRecord>;
  readonly revokeConsent: (actor: Actor, command: RevokeConsentCommand) => Promise<ConsentRecord>;
  readonly verifyAge: (actor: Actor, command: VerifyAgeCommand) => Promise<AgeVerificationRecord>;
  readonly updatePreferences: (actor: Actor, command: UpdatePreferencesCommand) => Promise<Preferences>;
  readonly exportAccountData: (actor: Actor) => Promise<AccountDataExport>;
  readonly requestAccountDeletion: (actor: Actor) => Promise<RequestAccountDeletionResult>;
};
function mapProfile(summary: AccountSummary): ProfileResponse {
  return {
    audience: summary.audience,
    audienceSetAt: summary.audienceSetAt?.toISOString() ?? null,
    onboarded: summary.onboarded,
    onboardedAt: summary.onboardedAt?.toISOString() ?? null,
  };
}
export function mapAccountSummary(summary: AccountSummary): AccountSummaryResponse {
  return {
    userId: summary.userId,
    ...mapProfile(summary),
    consents: mapConsents(summary),
    age: {
      method: summary.age.method,
      birthDateOnFile: summary.age.birthDateOnFile,
      verifiedAt: summary.age.verifiedAt?.toISOString() ?? null,
      meetsMinimumAge: summary.age.meetsMinimumAge,
    },
    preferences: mapPreferences(summary.preferences),
    teaser: {
      claimed: summary.teaser.claimed,
      claimedAt: summary.teaser.claimedAt?.toISOString() ?? null,
      runId: summary.teaser.runId ?? null,
    },
  };
}
function mapConsentSummary(summary: AccountConsentSummary) {
  return {
    decision: summary.decision,
    version: summary.version,
    providers: [...summary.providers],
    dataCategories: [...summary.dataCategories],
    decidedAt: summary.decidedAt?.toISOString() ?? null,
  };
}
function mapConsents(summary: AccountSummary): ConsentsResponse {
  return {
    terms: mapConsentSummary(summary.consents.terms),
    ai_data_processing: mapConsentSummary(summary.consents.ai_data_processing),
  };
}
function mapConsentRecord(record: ConsentRecord): ConsentRecordResponse {
  return {
    id: record.id,
    kind: record.kind,
    decision: record.decision,
    version: record.version,
    providers: [...record.providers],
    dataCategories: [...record.dataCategories],
    source: record.source,
    decidedAt: record.decidedAt.toISOString(),
  };
}
function mapAgeVerification(record: AgeVerificationRecord): AgeVerificationResponse {
  return {
    method: record.method,
    birthDateOnFile: record.birthDate != null,
    verifiedAt: record.verifiedAt.toISOString(),
  };
}
function mapPreferences(preferences: Preferences): PreferencesResponse {
  return {
    emailGenerationComplete: preferences.emailGenerationComplete,
    productUpdates: preferences.productUpdates,
    saveUploadedSelfies: preferences.saveUploadedSelfies,
    defaultAspectRatio: preferences.defaultAspectRatio,
    haptics: preferences.haptics,
    reduceMotion: preferences.reduceMotion,
    hideFailedGenerations: preferences.hideFailedGenerations,
    studioTourSeenAt: preferences.studioTourSeenAt?.toISOString() ?? null,
  };
}
function mapPreferencesPatch(body: UpdatePreferencesRequest): UpdatePreferencesCommand {
  return {
    ...body,
    studioTourSeenAt:
      body.studioTourSeenAt === undefined
        ? undefined
        : body.studioTourSeenAt === null
          ? null
          : new Date(body.studioTourSeenAt),
  };
}
function mapExport(data: AccountDataExport): AccountDataExportResponse {
  const { accounts, other } = data;
  return {
    exportedAt: data.exportedAt.toISOString(),
    userId: data.userId,
    accounts: {
      profile: accounts.profile
        ? {
            audience: accounts.profile.audience,
            audienceSetAt: accounts.profile.audienceSetAt?.toISOString() ?? null,
            onboardedAt: accounts.profile.onboardedAt?.toISOString() ?? null,
          }
        : null,
      consents: accounts.consents.map(mapConsentRecord),
      ageVerification: accounts.ageVerification ? mapAgeVerification(accounts.ageVerification) : null,
      preferences: {
        ...mapPreferences(accounts.preferences),
        updatedAt: accounts.preferences.updatedAt?.toISOString() ?? null,
      },
      teaser: accounts.teaser
        ? { claimedAt: accounts.teaser.claimedAt.toISOString(), runId: accounts.teaser.runId ?? null }
        : null,
    },
    other,
  };
}
function mapDeletion(result: RequestAccountDeletionResult): RequestDeletionResponse {
  return { outcome: result.outcome, retainedCategories: [...result.retainedCategories] };
}
export function createAccountsRoutes(defineRoute: DefineRoute, getUseCases: () => AccountsRouteUseCases) {
  return {
    patchProfile: defineRoute({
      access: 'user',
      body: patchProfileRequest,
      handle: async ({ actor, body }) => {
        const uc = getUseCases();
        if (body.audience !== undefined) await uc.setAudience(actor, { audience: body.audience });
        if (body.completeOnboarding) await uc.completeOnboarding(actor);
        return mapProfile(await uc.getAccountSummary(actor));
      },
    }),
    getConsents: defineRoute({
      access: 'user',
      handle: async ({ actor }) => mapConsents(await getUseCases().getAccountSummary(actor)),
    }),
    postConsent: defineRoute({
      access: 'user',
      body: consentDecisionRequest,
      successStatus: 201,
      handle: async ({ actor, body }) => {
        const uc = getUseCases();
        const record =
          body.decision === 'granted'
            ? await uc.recordConsent(actor, {
                kind: body.kind,
                version: body.version,
                providers: body.providers,
                dataCategories: body.dataCategories,
                source: body.source,
              })
            : await uc.revokeConsent(actor, { kind: body.kind, source: body.source });
        return mapConsentRecord(record);
      },
    }),
    postAgeVerification: defineRoute({
      access: 'user',
      body: verifyAgeRequest,
      handle: async ({ actor, body }) => mapAgeVerification(await getUseCases().verifyAge(actor, body)),
    }),
    getPreferences: defineRoute({
      access: 'user',
      handle: async ({ actor }) => mapPreferences((await getUseCases().getAccountSummary(actor)).preferences),
    }),
    patchPreferences: defineRoute({
      access: 'user',
      body: updatePreferencesRequest,
      handle: async ({ actor, body }) =>
        mapPreferences(await getUseCases().updatePreferences(actor, mapPreferencesPatch(body))),
    }),
    getExport: defineRoute({
      access: 'user',
      handle: async ({ actor }) => mapExport(await getUseCases().exportAccountData(actor)),
    }),
    postDeletion: defineRoute({
      access: 'user',
      handle: async ({ actor }) => mapDeletion(await getUseCases().requestAccountDeletion(actor)),
    }),
  };
}
