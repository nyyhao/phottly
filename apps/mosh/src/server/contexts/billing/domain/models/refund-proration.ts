export function prorateCreditsForRefund(
  totalCredits: number,
  refundedMinor: number,
  chargedMinor: number,
): number {
  if (totalCredits <= 0 || refundedMinor <= 0 || chargedMinor <= 0) return 0;
  return Math.max(1, Math.ceil((totalCredits * refundedMinor) / chargedMinor));
}
