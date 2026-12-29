import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '../../../application/ports';
export function subjectAnchorUrl(references: RunReferences): string {
  if (!references.subject) {
    throw new AppError(
      'internal',
      'generation.lane_subject_missing',
      'A lane mode ran without its subject persona.',
    );
  }
  return references.subject.anchorUrl;
}
export function withIdentityAngles(references: RunReferences, base: readonly string[]): string[] {
  return [...base, ...(references.subject?.angleUrls ?? [])];
}
export function hasIdentityAngles(references: RunReferences): boolean {
  return (references.subject?.angleUrls.length ?? 0) > 0;
}
export function partnerAnchorUrl(references: RunReferences, field = 'partnerPersonaId'): string | null {
  return references.personas[field]?.anchorUrl ?? null;
}
export function withPartnerReference(
  references: RunReferences,
  base: readonly string[],
  field = 'partnerPersonaId',
): string[] {
  const partner = partnerAnchorUrl(references, field);
  return partner ? [...base, partner] : [...base];
}
export function assetUrl(references: RunReferences, field: string): string | null {
  return references.assets[field]?.[0] ?? null;
}
