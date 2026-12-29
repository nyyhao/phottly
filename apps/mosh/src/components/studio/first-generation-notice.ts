const STORAGE_KEY = 'phottly_first_generation_notice_seen';
export function hasSeenFirstGenerationNotice(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}
export function markFirstGenerationNoticeSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {}
}
