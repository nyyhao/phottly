const META_PRIORITY = [
  'og:image:secure_url',
  'og:image',
  'og:image:url',
  'twitter:image',
  'twitter:image:src',
] as const;
function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&#38;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2f;/gi, '/')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
function attributeValue(tag: string, attribute: string): string | null {
  const match = tag.match(new RegExp(`\\b${attribute}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  if (!match) return null;
  return match[2] ?? match[3] ?? null;
}
export function extractPreviewImageUrl(html: string, pageUrl: string): string | null {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const found = new Map<string, string>();
  for (const tag of metaTags) {
    const key = attributeValue(tag, 'property') ?? attributeValue(tag, 'name');
    if (!key) continue;
    const normalizedKey = key.trim().toLowerCase();
    if (!(META_PRIORITY as readonly string[]).includes(normalizedKey)) continue;
    if (found.has(normalizedKey)) continue;
    const content = attributeValue(tag, 'content');
    if (content) found.set(normalizedKey, decodeEntities(content.trim()));
  }
  for (const key of META_PRIORITY) {
    const candidate = found.get(key);
    if (!candidate) continue;
    try {
      const resolved = new URL(candidate, pageUrl);
      if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
        return resolved.toString();
      }
    } catch {}
  }
  return null;
}
export async function readBodyWithCap(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let text = '';
  let received = 0;
  try {
    while (received < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return text + decoder.decode();
}
