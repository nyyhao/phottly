import type { Actor, Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { ConsentRecord } from '../domain/consent';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { accountsErrors } from './errors';
import type {
  AccountDataContributor,
  AgeVerificationRecord,
  AgeVerificationRepository,
  ConsentRepository,
  PreferencesRepository,
  ProfileRecord,
  ProfileRepository,
  TeaserClaimRecord,
  TeaserClaimRepository,
} from './ports';
export type AccountDataExport = {
  readonly exportedAt: Date;
  readonly userId: UserId;
  readonly accounts: {
    readonly profile: ProfileRecord | null;
    readonly consents: readonly ConsentRecord[];
    readonly ageVerification: AgeVerificationRecord | null;
    readonly preferences: Preferences & {
      readonly userId: UserId;
      readonly updatedAt: Date | null;
    };
    readonly teaser: TeaserClaimRecord | null;
  };
  readonly other: Readonly<Record<string, unknown>>;
};
export type ExportAccountDataDeps = {
  readonly profiles: ProfileRepository;
  readonly consents: ConsentRepository;
  readonly ageVerifications: AgeVerificationRepository;
  readonly preferences: PreferencesRepository;
  readonly teaserClaims: TeaserClaimRepository;
  readonly contributors: readonly AccountDataContributor[];
  readonly clock: Clock;
};
export const makeExportAccountData =
  (deps: ExportAccountDataDeps) =>
  async (actor: Actor): Promise<AccountDataExport> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const userId = actor.userId;
    const [profile, consentHistory, ageVerification, preferences, teaser] = await Promise.all([
      deps.profiles.get(userId),
      deps.consents.listHistory(userId),
      deps.ageVerifications.get(userId),
      deps.preferences.get(userId),
      deps.teaserClaims.get(userId),
    ]);
    const other: Record<string, unknown> = {};
    for (const contributor of deps.contributors) {
      other[contributor.section] = await contributor.collect(userId);
    }
    return {
      exportedAt: deps.clock.now(),
      userId,
      accounts: {
        profile,
        consents: consentHistory,
        ageVerification,
        preferences: preferences ?? { ...DEFAULT_PREFERENCES, userId, updatedAt: null },
        teaser,
      },
      other,
    };
  };
