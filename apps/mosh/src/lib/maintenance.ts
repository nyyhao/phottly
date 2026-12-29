const truthyValues = new Set(['1', 'true', 'yes', 'on', 'all']);

export function isSignInPaused(): boolean {
  return truthyValues.has(process.env.MAINTENANCE_MODE?.trim().toLowerCase() ?? '');
}
