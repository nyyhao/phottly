import { desc, eq } from 'drizzle-orm';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { EventsRepository, ModerationEvent } from '../../application/ports';
import { events } from './schema';
type EventRow = typeof events.$inferSelect;
function toEvent(row: EventRow): ModerationEvent {
  return {
    id: row.id,
    subjectUserId: row.subjectUserId as UserId | null,
    source: row.source,
    category: row.category,
    severity: row.severity,
    action: row.action,
    reason: row.reason,
    matchedTerms: row.matchedTerms,
    promptExcerpt: row.promptExcerpt,
    runId: row.runId as RunId | null,
    detail: row.detail as Record<string, unknown> | null,
    notifiedAt: row.notifiedAt,
    createdAt: row.createdAt,
  };
}
export function createEventsRepository(db: Database): EventsRepository {
  return {
    async insert(tx, event) {
      const executor = toDbTransaction(tx);
      await executor.insert(events).values({
        id: event.id,
        subjectUserId: event.subjectUserId,
        source: event.source,
        category: event.category,
        severity: event.severity,
        action: event.action,
        reason: event.reason,
        matchedTerms: event.matchedTerms ? [...event.matchedTerms] : null,
        promptExcerpt: event.promptExcerpt,
        runId: event.runId,
        detail: event.detail,
        notifiedAt: event.notifiedAt,
        createdAt: event.createdAt,
      });
    },
    async markNotified(tx, id, notifiedAt) {
      const executor = toDbTransaction(tx);
      await executor.update(events).set({ notifiedAt }).where(eq(events.id, id));
    },
    async recentForSubject(subjectUserId, limit) {
      const rows = await db
        .select()
        .from(events)
        .where(eq(events.subjectUserId, subjectUserId))
        .orderBy(desc(events.createdAt))
        .limit(limit);
      return rows.map(toEvent);
    },
  };
}
