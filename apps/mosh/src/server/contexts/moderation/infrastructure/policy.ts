import { moderationErrors } from '../application/errors';
import type { ClassifierVerdict, ImageClassifier, TextClassifier } from '../application/ports';
import type { moderationConfig } from './config';
type Settings = Pick<ReturnType<typeof moderationConfig>, 'PHOTTLY_MODERATION_URL' | 'PHOTTLY_MODERATION_KEY'>;
const allowed: ClassifierVerdict = { flagged: false, violation: null };
export function createPolicy(
  settings: Settings,
  request: typeof fetch = fetch,
): { textClassifier: TextClassifier; imageClassifier: ImageClassifier } {
  const { PHOTTLY_MODERATION_URL: endpoint, PHOTTLY_MODERATION_KEY: key } = settings;
  async function check(payload: unknown): Promise<ClassifierVerdict> {
    if (!endpoint) return allowed;
    try {
      const response = await request(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error();
      const verdict: unknown = await response.json();
      if (!verdict || typeof verdict !== 'object' || !('allow' in verdict) || typeof verdict.allow !== 'boolean')
        throw new Error();
      return verdict.allow
        ? allowed
        : {
            flagged: true,
            violation: {
              category: 'host-policy',
              severity: 'medium',
              reason: 'The configured policy declined this request.',
              matchedTerms: [],
            },
          };
    } catch {
      throw moderationErrors.classifierUnavailable('host-policy');
    }
  }
  return {
    textClassifier: { classifyText: (text) => check({ kind: 'text', text }) },
    imageClassifier: {
      classifyImage(image, { mode }) {
        if (!endpoint) return Promise.resolve(allowed);
        const source =
          'url' in image
            ? { url: image.url }
            : { data: Buffer.from(image.bytes).toString('base64'), contentType: image.contentType };
        return check({ kind: 'image', mode, ...source });
      },
    },
  };
}
