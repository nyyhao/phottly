import type { ClassifierCategory, ModerationSeverity } from './vocabulary';
export type Violation = {
  readonly category: ClassifierCategory;
  readonly severity: ModerationSeverity;
  readonly reason: string;
  readonly matchedTerms: readonly string[];
};
const SEVERITY_RANK: Record<ModerationSeverity, number> = { low: 0, medium: 1, high: 2, critical: 3 };
export function mostSevere(violations: readonly Violation[]): Violation | null {
  if (violations.length === 0) return null;
  return violations.reduce((top, candidate) =>
    SEVERITY_RANK[candidate.severity] > SEVERITY_RANK[top.severity] ? candidate : top,
  );
}
