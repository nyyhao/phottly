import type { DeckSlide, SlideshowDeckDocument } from '../deck-document';
import type { DeckPlanSeed } from './types';
const MAX_MAIN_TEXT = 120;
const MAX_SUB_TEXT = 90;
const MAX_CAPTION = 220;
const MIN_HASHTAGS = 3;
const MAX_HASHTAGS = 5;
const ECHO_JACCARD = 0.55;
const VALID_SHOT_KINDS = new Set(['persona', 'broll', 'object']);
const VALID_VISIBILITY = new Set(['face', 'distant', 'back', 'none']);
export type DeckValidationResult =
  | {
      ok: true;
      deck: SlideshowDeckDocument;
    }
  | {
      ok: false;
      reason: string;
    };
function tokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1),
  );
}
export function jaccard(a: string, b: string): number {
  const sa = tokenSet(a);
  const sb = tokenSet(b);
  if (!sa.size || !sb.size) return 0;
  let intersection = 0;
  for (const t of sa) if (sb.has(t)) intersection++;
  return intersection / (sa.size + sb.size - intersection);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}
function stripDashes(text: string): string {
  return text
    .replace(/\s*[—–]\s*$/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .trim();
}
function normalizeSlide(raw: unknown, index: number): DeckSlide | string {
  if (!isRecord(raw)) return `slide ${index + 1} is not an object`;
  const text = asTrimmedString(raw.text) ? stripDashes(asTrimmedString(raw.text)!) : null;
  if (!text) return `slide ${index + 1} has no text`;
  if (text.length > MAX_MAIN_TEXT) {
    return `slide ${index + 1} text is ${text.length} chars (max ${MAX_MAIN_TEXT})`;
  }
  const subTextRaw = raw.subText ?? raw.sub_text ?? null;
  const subText =
    typeof subTextRaw === 'string' && subTextRaw.trim() ? stripDashes(subTextRaw.trim()) || null : null;
  if (subText && subText.length > MAX_SUB_TEXT) {
    return `slide ${index + 1} subText is ${subText.length} chars (max ${MAX_SUB_TEXT})`;
  }
  const shotRaw = raw.shot;
  if (!isRecord(shotRaw)) return `slide ${index + 1} has no shot object`;
  const kindRaw = asTrimmedString(shotRaw.kind)?.toLowerCase() ?? '';
  const kind: DeckSlide['shot']['kind'] = VALID_SHOT_KINDS.has(kindRaw)
    ? (kindRaw as DeckSlide['shot']['kind'])
    : kindRaw.includes('persona') || kindRaw.includes('self')
      ? 'persona'
      : 'broll';
  const brief = asTrimmedString(shotRaw.brief);
  if (!brief || brief.length < 20) {
    return `slide ${index + 1} shot.brief missing or too thin (needs a real scene sentence)`;
  }
  const visibilityRaw =
    asTrimmedString(
      shotRaw.personaVisibility ?? (shotRaw as Record<string, unknown>).persona_visibility,
    )?.toLowerCase() ?? '';
  let personaVisibility: DeckSlide['shot']['personaVisibility'];
  if (VALID_VISIBILITY.has(visibilityRaw)) {
    personaVisibility = visibilityRaw as DeckSlide['shot']['personaVisibility'];
  } else if (kind === 'persona') {
    personaVisibility = visibilityRaw.includes('back')
      ? 'back'
      : visibilityRaw.includes('dist') || visibilityRaw.includes('far') || visibilityRaw.includes('small')
        ? 'distant'
        : 'face';
  } else {
    personaVisibility = 'none';
  }
  if (kind !== 'persona' && personaVisibility === 'face') {
    personaVisibility = 'none';
  }
  if (kind === 'persona' && personaVisibility === 'none') {
    personaVisibility = 'face';
  }
  return {
    role: 'item',
    text,
    subText,
    shot: { kind, brief, personaVisibility },
  };
}
export function validateDeck(
  raw: unknown,
  seed: DeckPlanSeed,
  recentHooks: readonly string[] = [],
): DeckValidationResult {
  if (!isRecord(raw)) return { ok: false, reason: 'deck is not a JSON object' };
  const topic = asTrimmedString(raw.topic);
  if (!topic) return { ok: false, reason: 'deck has no topic' };
  const slidesRaw = raw.slides;
  if (!Array.isArray(slidesRaw)) return { ok: false, reason: 'deck.slides is not an array' };
  if (slidesRaw.length !== seed.slideCount) {
    return { ok: false, reason: `deck has ${slidesRaw.length} slides, seed requires exactly ${seed.slideCount}` };
  }
  const slides: DeckSlide[] = [];
  for (let i = 0; i < slidesRaw.length; i++) {
    const normalized = normalizeSlide(slidesRaw[i], i);
    if (typeof normalized === 'string') return { ok: false, reason: normalized };
    slides.push({ ...normalized, role: seed.roles[i]! });
  }
  if (seed.lane === 'photo_dump') {
    const first = slides[0]!.text;
    if (!slides.every((s) => s.text === first)) {
      return { ok: false, reason: 'photo_dump deck must repeat the exact same line on every slide' };
    }
  }
  if (seed.hookNumber != null) {
    const itemCount = slides.filter((s) => s.role === 'item').length;
    if (itemCount !== seed.hookNumber) {
      return { ok: false, reason: `deck has ${itemCount} item slides but the hook promises ${seed.hookNumber}` };
    }
    const hook = slides.find((s) => s.role === 'hook');
    if (hook && !hook.text.includes(String(seed.hookNumber))) {
      return { ok: false, reason: `hook text must contain the number ${seed.hookNumber}` };
    }
  }
  const captionRaw = asTrimmedString(raw.caption);
  const caption = captionRaw ? stripDashes(captionRaw) : null;
  if (!caption) return { ok: false, reason: 'deck has no caption' };
  if (caption.length > MAX_CAPTION) {
    return { ok: false, reason: `caption is ${caption.length} chars (max ${MAX_CAPTION})` };
  }
  const hashtagsRaw = raw.hashtags;
  if (!Array.isArray(hashtagsRaw)) return { ok: false, reason: 'deck.hashtags is not an array' };
  const hashtags = hashtagsRaw
    .map((h) => (typeof h === 'string' ? h.trim() : ''))
    .filter(Boolean)
    .map((h) => (h.startsWith('#') ? h : `#${h}`))
    .slice(0, MAX_HASHTAGS);
  if (hashtags.length < MIN_HASHTAGS) {
    return { ok: false, reason: `deck has ${hashtags.length} hashtags (need ${MIN_HASHTAGS}-${MAX_HASHTAGS})` };
  }
  const hookText = slides[0]!.text;
  for (const recent of recentHooks) {
    if (jaccard(hookText, recent) >= ECHO_JACCARD) {
      return { ok: false, reason: 'hook near-duplicates a recent deck' };
    }
  }
  return {
    ok: true,
    deck: {
      niche: seed.niche,
      lane: seed.lane,
      topic,
      slides,
      caption,
      hashtags,
      textStyle: seed.textStyle,
      textPosition: seed.textPosition,
    },
  };
}
