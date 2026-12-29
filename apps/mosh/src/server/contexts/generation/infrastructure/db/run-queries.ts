import { and, count, countDistinct, desc, eq, getColumns, gte, isNull, sql, type SQL } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { RunId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type {
  AdminRunListFilter,
  AdminRunQueries,
  ProviderCallRecord,
  RunQueries,
  SlotPromptRecord,
} from '../../application/ports';
import { corruptRun } from '../../domain/errors';
import { isModelKey } from '../../domain/models/model-keys';
import { isModeKey } from '../../domain/modes/mode-keys';
import type { Provider } from '../../domain/vocabulary';
import type { GenerationRunState } from '../../domain/run/generation-run';
import type { SlotPlan } from '../../domain/run/run-slot';
import { loadRunStates, type RunRow } from './run-repository';
import { providerCalls, runs, runSlots } from './schema';
export function createRunQueries(db: Database): RunQueries {
  return {
    async getRun(ownerId, runId) {
      return firstRun(db, and(eq(runs.id, runId), eq(runs.userId, ownerId), isNull(runs.deletedAt)));
    },
    async getAnyRun(runId) {
      return firstRun(db, eq(runs.id, runId));
    },
    async listChildrenOf(runId) {
      const rows = await db
        .select()
        .from(runs)
        .where(and(eq(runs.parentRunId, runId), isNull(runs.deletedAt)))
        .orderBy(desc(runs.createdAt), desc(runs.id));
      return loadRunStates(db, rows);
    },
    async listRuns(ownerId, filter) {
      return pageOfRuns(
        db,
        [
          eq(runs.userId, ownerId),
          isNull(runs.deletedAt),
          filter.surface === undefined ? undefined : eq(runs.surface, filter.surface),
          filter.subjectPersonaId === undefined ? undefined : eq(runs.subjectPersonaId, filter.subjectPersonaId),
          filter.status === undefined ? undefined : eq(runs.status, filter.status),
        ],
        filter,
      );
    },
  };
}
export function createAdminRunQueries(db: Database): AdminRunQueries {
  return {
    async listQueue(filter) {
      return pageOfRuns(db, queueConditions(filter), filter);
    },
    async countQueue(filter) {
      const [row] = await db
        .select({ count: count() })
        .from(runs)
        .where(and(...queueConditions(filter)));
      return row?.count ?? 0;
    },
    async countForOwner(ownerId) {
      const [row] = await db.select({ count: count() }).from(runs).where(eq(runs.userId, ownerId));
      return row?.count ?? 0;
    },
    async getRunTrace(runId: RunId) {
      const run = await firstRun(db, eq(runs.id, runId));
      if (!run) return null;
      const calls = await db
        .select()
        .from(providerCalls)
        .where(eq(providerCalls.runId, runId))
        .orderBy(providerCalls.startedAt);
      return {
        run,
        providerCalls: calls.map((call): ProviderCallRecord => ({
          id: call.id,
          runId: call.runId as RunId,
          slotIndex: call.slotIndex,
          stage: call.stage,
          provider: call.provider,
          status: call.status,
          model: call.model,
          taskId: call.providerTaskId,
          attempt: call.attempt,
          isFallback: call.isFallback,
          errorCode: call.errorCode as ProviderCallRecord['errorCode'],
          request: call.request,
          errorDetail: call.errorDetail,
          startedAt: call.startedAt,
          finishedAt: call.finishedAt,
        })),
      };
    },
    async providerUsage(since) {
      const rows = await db
        .select({ provider: providerCalls.provider, status: providerCalls.status, count: count() })
        .from(providerCalls)
        .where(gte(providerCalls.startedAt, since))
        .groupBy(providerCalls.provider, providerCalls.status)
        .orderBy(providerCalls.provider, providerCalls.status);
      return rows;
    },
    async providerFallbacks(since) {
      const rows = await db
        .select({ provider: providerCalls.provider, count: countDistinct(providerCalls.runId) })
        .from(providerCalls)
        .where(
          and(
            eq(providerCalls.isFallback, true),
            eq(providerCalls.status, 'succeeded'),
            gte(providerCalls.startedAt, since),
          ),
        )
        .groupBy(providerCalls.provider);
      return rows.map((row) => ({ provider: row.provider as Provider, count: row.count }));
    },
    async findSlotByAssetId(assetId): Promise<SlotPromptRecord | null> {
      const [row] = await db
        .select({
          runId: runSlots.runId,
          mode: runs.mode,
          model: runs.renderModel,
          plan: runSlots.plan,
          input: runs.input,
        })
        .from(runSlots)
        .innerJoin(runs, eq(runs.id, runSlots.runId))
        .where(eq(runSlots.assetId, assetId))
        .limit(1);
      if (!row) return null;
      if (!isModeKey(row.mode)) throw corruptRun(`unknown mode ${row.mode}`, { assetId });
      if (row.model !== null && !isModelKey(row.model))
        throw corruptRun(`unknown model ${row.model}`, { assetId });
      return {
        runId: row.runId as RunId,
        mode: row.mode,
        model: row.model,
        prompt: promptFromPlan(row.plan as SlotPlan | null),
        runPrompt: promptFromInput(row.input),
      };
    },
  };
}
function queueConditions(filter: Omit<AdminRunListFilter, 'cursor' | 'limit'>): (SQL | undefined)[] {
  return [
    filter.status === undefined ? undefined : eq(runs.status, filter.status),
    filter.ownerId === undefined ? undefined : eq(runs.userId, filter.ownerId),
    filter.mode === undefined ? undefined : eq(runs.mode, filter.mode),
  ];
}
function promptFromPlan(plan: SlotPlan | null): string | null {
  const prompt = plan?.prompt;
  return typeof prompt === 'string' ? prompt : null;
}
function promptFromInput(input: unknown): string | null {
  if (typeof input !== 'object' || input === null || !('prompt' in input)) return null;
  const prompt = (
    input as {
      readonly prompt: unknown;
    }
  ).prompt;
  return typeof prompt === 'string' ? prompt : null;
}
async function firstRun(db: Database, where: SQL | undefined): Promise<GenerationRunState | null> {
  const rows = await db.select().from(runs).where(where).limit(1);
  const [state] = await loadRunStates(db, rows);
  return state ?? null;
}
async function pageOfRuns(
  db: Database,
  conditions: readonly (SQL | undefined)[],
  page: {
    readonly cursor?: string;
    readonly limit: number;
  },
): Promise<Page<GenerationRunState>> {
  const after = page.cursor === undefined ? undefined : decodeCursor(page.cursor);
  const rows: (RunRow & {
    createdAtText: string;
  })[] = await db
    .select({ ...getColumns(runs), createdAtText: sql<string>`${runs.createdAt}::text` })
    .from(runs)
    .where(
      and(
        ...conditions,
        after === undefined
          ? undefined
          : sql`(${runs.createdAt}, ${runs.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
      ),
    )
    .orderBy(desc(runs.createdAt), desc(runs.id))
    .limit(page.limit + 1);
  const pageRows = rows.slice(0, page.limit);
  const last = pageRows.at(-1);
  return {
    items: await loadRunStates(db, pageRows),
    nextCursor:
      rows.length > page.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
  };
}
