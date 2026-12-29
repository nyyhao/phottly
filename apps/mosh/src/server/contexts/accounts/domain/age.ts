export const MINIMUM_AGE = 18;
export const ATTESTATION_ALLOWED = true;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
export function parseBirthDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const parsed = new Date(`${year}-${month}-${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (parsed.toISOString().slice(0, 10) !== `${year}-${month}-${day}`) return null;
  if (parsed > new Date()) return null;
  if (parsed < new Date('1900-01-02T00:00:00Z')) return null;
  return `${year}-${month}-${day}`;
}
export function ageOn(birthDate: string, now: Date): number {
  const birth = new Date(`${birthDate}T00:00:00Z`);
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDelta = now.getUTCMonth() - birth.getUTCMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
}
export function meetsMinimumAge(birthDate: string, now: Date): boolean {
  return ageOn(birthDate, now) >= MINIMUM_AGE;
}
export function isBlockedByAge(birthDate: string | null, now: Date): boolean {
  if (!birthDate) return false;
  return !meetsMinimumAge(birthDate, now);
}
