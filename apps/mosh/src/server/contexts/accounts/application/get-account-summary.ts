import type { Actor, Clock } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { isBlockedByAge } from '../domain/age';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import type { AgeVerificationMethod, Audience, ConsentKind } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type {
  ConsentRepository,
  AgeVerificationRepository,
  PreferencesRepository,
  ProfileRepository,
  TeaserClaimRepository,
} from './ports';
export type AccountConsentSummary = {
  readonly decision: 'granted' | 'revoked' | 'never_decided';
  readonly version: string | null;
  readonly providers: readonly string[];
  readonly dataCategories: readonly string[];
  readonly decidedAt: Date | null;
};
export type AccountAgeSummary = {
  readonly method: AgeVerificationMethod | null;
  readonly birthDateOnFile: boolean;
  readonly verifiedAt: Date | null;
  readonly meetsMinimumAge: boolean;
};
export type AccountTeaserSummary = {
  readonly claimed: boolean;
  readonly claimedAt: Date | null;
  readonly runId: RunId | null;
};
export type AccountSummary = {
  readonly userId: UserId;
  readonly audience: Audience;
  readonly audienceSetAt: Date | null;
  readonly onboarded: boolean;
  readonly onboardedAt: Date | null;
  readonly consents: Readonly<Record<ConsentKind, AccountConsentSummary>>;
  readonly age: AccountAgeSummary;
  readonly preferences: Preferences;
  readonly teaser: AccountTeaserSummary;
};
export type GetAccountSummaryDeps = {
  readonly profiles: ProfileRepository;
  readonly consents: ConsentRepository;
  readonly ageVerifications: AgeVerificationRepository;
  readonly preferences: PreferencesRepository;
  readonly teaserClaims: TeaserClaimRepository;
  readonly clock: Clock;
};
const CONSENT_KINDS: readonly ConsentKind[] = ['terms', 'ai_data_processing'];
export const makeGetAccountSummary =
  (deps: GetAccountSummaryDeps) =>
  async (actor: Actor, userId?: UserId): Promise<AccountSummary> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    if (userId !== undefined && userId !== actor.userId && !actor.isAdmin) throw accountsErrors.summaryForbidden();
    const subject = userId ?? actor.userId;
    const [profile, consentEntries, age, preferences, teaser] = await Promise.all([
      deps.profiles.get(subject),
      Promise.all(CONSENT_KINDS.map((kind) => deps.consents.getCurrent(subject, kind))),
      deps.ageVerifications.get(subject),
      deps.preferences.get(subject),
      deps.teaserClaims.get(subject),
    ]);
    const consents = Object.fromEntries(
      CONSENT_KINDS.map((kind, index) => {
        const current = consentEntries[index];
        const summary: AccountConsentSummary = current
          ? {
              decision: current.decision,
              version: current.version,
              providers: current.providers,
              dataCategories: current.dataCategories,
              decidedAt: current.decidedAt,
            }
          : { decision: 'never_decided', version: null, providers: [], dataCategories: [], decidedAt: null };
        return [kind, summary];
      }),
    ) as Record<ConsentKind, AccountConsentSummary>;
    return {
      userId: subject,
      audience: profile?.audience ?? 'unset',
      audienceSetAt: profile?.audienceSetAt ?? null,
      onboarded: profile?.onboardedAt != null,
      onboardedAt: profile?.onboardedAt ?? null,
      consents,
      age: {
        method: age?.method ?? null,
        birthDateOnFile: age?.birthDate != null,
        verifiedAt: age?.verifiedAt ?? null,
        meetsMinimumAge: age != null && !isBlockedByAge(age.birthDate, deps.clock.now()),
      },
      preferences: preferences ?? DEFAULT_PREFERENCES,
      teaser: { claimed: teaser != null, claimedAt: teaser?.claimedAt ?? null, runId: teaser?.runId ?? null },
    };
  };
