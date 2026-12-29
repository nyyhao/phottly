import type { UserId } from '@/server/kernel/domain/brand';
import { consentSourceReserved } from './errors';
import type { ConsentDecision, ConsentKind, ConsentSource } from './vocabulary';
export type ConsentRecord = {
  readonly id: string;
  readonly userId: UserId;
  readonly kind: ConsentKind;
  readonly decision: ConsentDecision;
  readonly version: string | null;
  readonly providers: readonly string[];
  readonly dataCategories: readonly string[];
  readonly source: ConsentSource;
  readonly decidedAt: Date;
};
export function createConsentDecision(
  input: Omit<ConsentRecord, 'id' | 'decidedAt'> & {
    id: string;
    decidedAt: Date;
  },
): ConsentRecord {
  if (input.source === 'backfill') {
    throw consentSourceReserved(input.source);
  }
  return { ...input };
}
