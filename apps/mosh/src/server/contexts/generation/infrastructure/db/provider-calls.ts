import { and, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { IdGenerator } from '@/server/kernel/application/ports';
import type { RunId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { CancellableProviderCall, ProviderCallsPort, ProviderTask } from '../../application/ports';
import { MODEL_CATALOG, type ProviderConcurrencyGroup } from '../../domain/models/catalog';
import { MODEL_KEYS, type ModelKey } from '../../domain/models/model-keys';
import type { Provider } from '../../domain/vocabulary';
import { providerCalls } from './schema';
export type ProviderGroupLimits = Readonly<Record<ProviderConcurrencyGroup, number>>;
export type ExpectedProvider = (model: ModelKey) => Provider;
export function createProviderCalls(
  db: Database,
  ids: IdGenerator,
  limits: ProviderGroupLimits,
  expectedProvider: ExpectedProvider,
): ProviderCallsPort {
  return {
    openRenderCall: ({ runId, slotIndex, model }) =>
      db.transaction(async (tx) => {
        const [open] = await tx
          .select()
          .from(providerCalls)
          .where(openRenderCallOf(runId, slotIndex))
          .orderBy(desc(providerCalls.startedAt))
          .limit(1);
        if (open) {
          const submitted: ProviderTask | null =
            open.providerTaskId === null
              ? null
              : { provider: open.provider, taskId: open.providerTaskId, isFallback: open.isFallback };
          return { callId: open.id, submitted };
        }
        const entry = MODEL_CATALOG[model];
        if (entry.lifecycle !== 'active') return null;
        const group = entry.providerGroup;
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`generation.provider_group:${group}`}))`);
        const [inGroup] = await tx
          .select({ open: count() })
          .from(providerCalls)
          .where(
            and(
              eq(providerCalls.stage, 'render'),
              eq(providerCalls.status, 'submitted'),
              inArray(providerCalls.model, modelsOf(group)),
            ),
          );
        if ((inGroup?.open ?? 0) >= limits[group]) return null;
        const [previous] = await tx
          .select({ attempts: count() })
          .from(providerCalls)
          .where(
            and(
              eq(providerCalls.runId, runId),
              eq(providerCalls.slotIndex, slotIndex),
              eq(providerCalls.stage, 'render'),
            ),
          );
        const callId = ids.newId();
        await tx.insert(providerCalls).values({
          id: callId,
          runId,
          slotIndex,
          stage: 'render',
          provider: expectedProvider(model),
          model,
          attempt: (previous?.attempts ?? 0) + 1,
          isFallback: false,
          status: 'submitted',
        });
        return { callId, submitted: null };
      }),
    async recordSubmitted(callId, task) {
      await db
        .update(providerCalls)
        .set({ provider: task.provider, providerTaskId: task.taskId, isFallback: task.isFallback })
        .where(eq(providerCalls.id, callId));
    },
    async closeRenderCall(callId, outcome, errorCode) {
      await db
        .update(providerCalls)
        .set({ status: outcome, errorCode: errorCode ?? null, finishedAt: sql`now()` })
        .where(and(eq(providerCalls.id, callId), eq(providerCalls.status, 'submitted')));
    },
    async closeOpenRenderCalls(tx, runId, slotIndex, outcome) {
      const executor = toDbTransaction(tx);
      await executor
        .update(providerCalls)
        .set({ status: outcome, finishedAt: sql`now()` })
        .where(
          and(
            eq(providerCalls.runId, runId),
            eq(providerCalls.stage, 'render'),
            eq(providerCalls.status, 'submitted'),
            ...(slotIndex === null ? [] : [eq(providerCalls.slotIndex, slotIndex)]),
          ),
        );
    },
    async listCancelledRenderCalls(runId): Promise<readonly CancellableProviderCall[]> {
      const rows = await db
        .select({
          slotIndex: providerCalls.slotIndex,
          provider: providerCalls.provider,
          taskId: providerCalls.providerTaskId,
        })
        .from(providerCalls)
        .where(
          and(
            eq(providerCalls.runId, runId),
            eq(providerCalls.stage, 'render'),
            eq(providerCalls.status, 'cancelled'),
            isNotNull(providerCalls.providerTaskId),
            isNotNull(providerCalls.slotIndex),
          ),
        );
      const calls: CancellableProviderCall[] = [];
      for (const row of rows) {
        if (row.slotIndex === null || row.taskId === null) continue;
        calls.push({ slotIndex: row.slotIndex, provider: row.provider, taskId: row.taskId });
      }
      return calls;
    },
  };
}
function openRenderCallOf(runId: RunId, slotIndex: number) {
  return and(
    eq(providerCalls.runId, runId),
    eq(providerCalls.slotIndex, slotIndex),
    eq(providerCalls.stage, 'render'),
    eq(providerCalls.status, 'submitted'),
  );
}
function modelsOf(group: ProviderConcurrencyGroup): ModelKey[] {
  return MODEL_KEYS.filter((key) => {
    const entry = MODEL_CATALOG[key];
    return entry.lifecycle === 'active' && entry.providerGroup === group;
  });
}
