export function extractEmailDomain(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.indexOf('@');
  if (at < 0) return null;
  const domain = trimmed.slice(at + 1);
  return domain.length > 0 ? domain : null;
}
