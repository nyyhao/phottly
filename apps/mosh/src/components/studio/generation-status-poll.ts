import { meResponse } from '@/contracts/accounts';
import { getRunResponse, type RunViewResponse } from '@/contracts/generation';
import { apiClient, paths } from '@/features/api';
import { legacyGenerationModeForRunMode, runStatusToGenerationStatus } from './studio.utils';
import type { GenerationStatus } from './studio.types';
export type GenerationStatusPayload = {
  generationId: string;
  status?: GenerationStatus;
  errorMessage?: string | null;
  creditsRemaining?: number | null;
  imageUrl?: string | null;
  originalImageUrl?: string | null;
  imageUrls?: string[] | null;
  originalImageUrls?: string[] | null;
  metadata?: Record<string, unknown> | null;
  run?: RunViewResponse;
};
export function getAdaptivePollDelayMs(unchangedRounds: number, baseMs = 4000): number {
  if (unchangedRounds < 3) return baseMs;
  if (unchangedRounds < 8) return baseMs * 2;
  return Math.min(baseMs * 4, 20000);
}
export async function fetchGenerationStatusBatch(generationIds: string[]): Promise<GenerationStatusPayload[]> {
  if (generationIds.length === 0) {
    return [];
  }
  const results = await Promise.all(
    generationIds.map(async (generationId) => {
      try {
        const run = await apiClient.request({
          method: 'GET',
          path: paths.run(generationId),
          response: getRunResponse,
        });
        const urls = run.slots
          .map((slot) => slot.deliveryUrl)
          .filter((url): url is string => typeof url === 'string' && url.length > 0);
        const status = runStatusToGenerationStatus(run.status);
        const creditsRemaining =
          run.refundedCredits > 0
            ? await apiClient
                .request({ method: 'GET', path: paths.me(), response: meResponse })
                .then((me) => me.creditsBalance)
                .catch(() => null)
            : null;
        const payload: GenerationStatusPayload = {
          generationId,
          status,
          creditsRemaining,
          errorMessage: run.failure?.message ?? null,
          imageUrl: urls[0] ?? null,
          originalImageUrl: urls[0] ?? null,
          imageUrls: urls,
          originalImageUrls: urls,
          metadata: {
            generationStatus: status,
            generationMode: legacyGenerationModeForRunMode(run.mode),
            successfulFrameCount: run.deliveredCount,
          },
          run,
        };
        return payload;
      } catch {
        return null;
      }
    }),
  );
  return results.filter((payload): payload is GenerationStatusPayload => payload !== null);
}
