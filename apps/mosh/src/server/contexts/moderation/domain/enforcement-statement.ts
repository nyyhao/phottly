export function buildEnforcementStatement(action: {
  kind: 'identity_block' | 'suspension';
  issuedAt: Date;
  permanent: boolean;
  reason: string;
  liftsAt?: Date | null;
}) {
  const status = action.kind === 'suspension' ? 'Your account is suspended' : 'Access is restricted';
  const until = action.permanent ? ' permanently' : action.liftsAt ? ` until ${action.liftsAt.toISOString()}` : '';
  return `${status}${until}. ${action.reason} Contact the studio operator for help.`;
}
