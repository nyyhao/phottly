import { and, eq, lt } from 'drizzle-orm';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { WebhookClaim, WebhookEventRepository } from '../../application/ports';
import type { Provider } from '../../domain/vocabulary';
import { webhookEvents } from './schema';
export function createWebhookEventRepository(db: Database): WebhookEventRepository {
  const where = (provider: Provider, eventId: string) =>
    and(eq(webhookEvents.provider, provider), eq(webhookEvents.eventId, eventId));
  return {
    async claim(provider, eventId, eventType, livemode, payload, staleAfterMs): Promise<WebhookClaim> {
      const now = new Date();
      try {
        await db.insert(webhookEvents).values({
          provider,
          eventId,
          eventType,
          livemode,
          status: 'processing',
          processingStartedAt: now,
          payload: payload ?? null,
        });
        return 'claimed';
      } catch (error) {
        if (!isUniqueViolation(error, 'webhook_events_pkey')) throw error;
      }
      const [existing] = await db.select().from(webhookEvents).where(where(provider, eventId));
      if (!existing) return 'duplicate';
      if (existing.status === 'failed') {
        const [reclaimed] = await db
          .update(webhookEvents)
          .set({ status: 'processing', processingStartedAt: now, failedAt: null, error: null })
          .where(and(where(provider, eventId), eq(webhookEvents.status, 'failed')))
          .returning({ eventId: webhookEvents.eventId });
        return reclaimed ? 'claimed' : 'duplicate';
      }
      if (existing.status === 'processing') {
        const startedAt = existing.processingStartedAt;
        const isStale = startedAt !== null && now.getTime() - startedAt.getTime() > staleAfterMs;
        if (!isStale) return 'duplicate';
        const staleCutoff = new Date(now.getTime() - staleAfterMs);
        const [reclaimed] = await db
          .update(webhookEvents)
          .set({ processingStartedAt: now, failedAt: null, error: null })
          .where(
            and(
              where(provider, eventId),
              eq(webhookEvents.status, 'processing'),
              lt(webhookEvents.processingStartedAt, staleCutoff),
            ),
          )
          .returning({ eventId: webhookEvents.eventId });
        return reclaimed ? 'claimed' : 'duplicate';
      }
      return 'duplicate';
    },
    async markProcessed(provider, eventId) {
      await db
        .update(webhookEvents)
        .set({ status: 'processed', processedAt: new Date(), failedAt: null, error: null })
        .where(where(provider, eventId));
    },
    async markFailed(provider, eventId, error) {
      await db
        .update(webhookEvents)
        .set({ status: 'failed', failedAt: new Date(), error: error.slice(0, 1000) })
        .where(where(provider, eventId));
    },
    async getStatus(provider, eventId) {
      const [row] = await db
        .select({ status: webhookEvents.status })
        .from(webhookEvents)
        .where(where(provider, eventId));
      return row?.status ?? null;
    },
  };
}
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
