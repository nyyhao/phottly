import type { Settings } from '@/lib/studio';
import { readBytesWithCap } from './bytes';
import { StudioError } from './errors';
import { record, type Transport } from './providers/http';

// Optional operator policy. Provider safety settings remain in force in either case.
export async function review(settings: Settings, references: Buffer[], transport: Transport) {
  const endpoint = process.env.PHOTTLY_MODERATION_URL?.trim();
  if (!endpoint) return;
  const key = process.env.PHOTTLY_MODERATION_KEY;
  let decision: unknown;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
    const result = await transport(url.href, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({
        settings,
        images: references.map((bytes) => 'data:image/jpeg;base64,' + bytes.toString('base64')),
      }),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    if (!result.ok) {
      await result.body?.cancel();
      throw new Error();
    }
    decision = record(JSON.parse((await readBytesWithCap(result, 4096)).toString())).allow;
    if (typeof decision !== 'boolean') throw new Error();
  } catch {
    throw new StudioError(
      503,
      'The configured content check is unavailable. Nothing was sent for generation.',
    );
  }
  if (!decision) throw new StudioError(422, 'This request did not pass the studio content policy.');
}
