import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Transaction } from '@/server/kernel/application/ports';
import type {
  AssetId,
  LedgerEntryId,
  PersonaId,
  RunId,
  UserId,
  WorkflowRunId,
} from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import {
  executorFor,
  toDbTransaction,
  type Database,
  type DbExecutor,
} from '@/server/kernel/infrastructure/db/client';
import type { RunRepository } from '../../application/ports';
import { isModelKey } from '../../domain/models/model-keys';
import { isModeKey } from '../../domain/modes/mode-keys';
import { FAILURE_MESSAGES, GenerationRun, type GenerationRunState } from '../../domain/run/generation-run';
import type { RunSlot } from '../../domain/run/run-slot';
import { runs, runSlots } from './schema';
export function createRunRepository(db: Database): RunRepository {
  return {
    async insert(tx, run) {
      const executor = toDbTransaction(tx);
      const state = run.toState();
      try {
        await executor.insert(runs).values(runRow(state));
      } catch (error) {
        if (isUniqueViolation(error, 'runs_user_client_request_key')) {
          throw new AppError('conflict', 'generation.duplicate_request', 'This request already started a run.', {
            cause: error,
          });
        }
        throw error;
      }
      await executor.insert(runSlots).values(state.slots.map((slot) => slotRow(state.id, slot)));
    },
    async getForUpdate(tx, runId) {
      const executor = toDbTransaction(tx);
      const [row] = await executor.select().from(runs).where(eq(runs.id, runId)).for('update');
      return row ? load(executor, row) : null;
    },
    async save(tx, run) {
      const executor = toDbTransaction(tx);
      const state = run.toState();
      const { id: _id, userId: _userId, createdAt: _createdAt, ...changes } = runRow(state);
      await executor.update(runs).set(changes).where(eq(runs.id, state.id));
      await executor
        .insert(runSlots)
        .values(state.slots.map((slot) => slotRow(state.id, slot)))
        .onConflictDoUpdate({
          target: [runSlots.runId, runSlots.slotIndex],
          set: {
            status: sql`excluded.status`,
            title: sql`excluded.title`,
            plan: sql`excluded.plan`,
            assetId: sql`excluded.asset_id`,
            captionText: sql`excluded.caption_text`,
            captionX: sql`excluded.caption_x`,
            captionY: sql`excluded.caption_y`,
            failureCode: sql`excluded.failure_code`,
            startedAt: sql`excluded.started_at`,
            finishedAt: sql`excluded.finished_at`,
          },
        });
    },
    async findByClientRequestId(ownerId: UserId, clientRequestId: string, tx?: Transaction) {
      const executor = executorFor(db, tx);
      const [row] = await executor
        .select()
        .from(runs)
        .where(and(eq(runs.userId, ownerId), eq(runs.clientRequestId, clientRequestId)));
      return row ? load(executor, row) : null;
    },
  };
}
export type RunRow = typeof runs.$inferSelect;
type SlotRow = typeof runSlots.$inferSelect;
const documentSchema = z.record(z.string(), z.unknown());
async function load(executor: DbExecutor, row: RunRow): Promise<GenerationRun> {
  const [state] = await loadRunStates(executor, [row]);
  return GenerationRun.rehydrate(state!);
}
export async function loadRunStates(executor: DbExecutor, rows: readonly RunRow[]): Promise<GenerationRunState[]> {
  if (rows.length === 0) return [];
  const slots = await executor
    .select()
    .from(runSlots)
    .where(
      inArray(
        runSlots.runId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(runSlots.runId), asc(runSlots.slotIndex));
  const slotsByRun = Map.groupBy(slots, (slot) => slot.runId);
  return rows.map((row) => GenerationRun.rehydrate(toState(row, slotsByRun.get(row.id) ?? [])).toState());
}
function toState(row: RunRow, slots: readonly SlotRow[]): GenerationRunState {
  const corrupt = (reason: string) =>
    new AppError('internal', 'generation.corrupt_run', `Stored run is inconsistent: ${reason}`, {
      details: { runId: row.id },
    });
  if (!isModeKey(row.mode)) throw corrupt(`unknown mode ${row.mode}`);
  if (row.renderModel !== null && !isModelKey(row.renderModel)) throw corrupt(`unknown model ${row.renderModel}`);
  const input = documentSchema.safeParse(row.input);
  if (!input.success) throw corrupt('input is not an object');
  return {
    id: row.id as RunId,
    ownerId: row.userId as UserId,
    mode: row.mode,
    modeVersion: row.modeVersion,
    surface: row.surface,
    subjectPersonaId: row.subjectPersonaId as PersonaId | null,
    origin: row.origin,
    clientRequestId: row.clientRequestId,
    input: input.data,
    renderModel: row.renderModel,
    status: row.status,
    stage: row.stage,
    slots: slots.map((slot) => toSlot(slot, corrupt)),
    pricing: {
      chargedCredits: row.chargedCredits,
      planningFeeCredits: row.planningFeeCredits,
      perOutputCredits: row.perOutputCredits,
      chargeEntryId: row.chargeEntryId as LedgerEntryId | null,
      refundEntryId: row.refundEntryId as LedgerEntryId | null,
      refundedCredits: row.refundedCredits,
      allowance: row.allowance,
      teaser: row.isTeaser,
    },
    lineage: {
      parentRunId: row.parentRunId as RunId | null,
      parentSlotIndex: row.parentSlotIndex,
      workflowRunId: row.workflowRunId as WorkflowRunId | null,
      workflowNodeId: row.workflowNodeId,
    },
    failure:
      row.failureCode === null
        ? null
        : { code: row.failureCode, message: row.failureMessage ?? FAILURE_MESSAGES[row.failureCode] },
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    cancelledAt: row.cancelledAt,
    deletedAt: row.deletedAt,
  };
}
function toSlot(row: SlotRow, corrupt: (reason: string) => AppError): RunSlot {
  let plan: RunSlot['plan'] = null;
  if (row.plan !== null) {
    const parsed = documentSchema.safeParse(row.plan);
    if (!parsed.success) throw corrupt(`slot ${row.slotIndex} plan is not an object`);
    plan = parsed.data;
  }
  return {
    index: row.slotIndex,
    status: row.status,
    title: row.title,
    plan,
    assetId: row.assetId as AssetId | null,
    failureCode: row.failureCode,
    caption: row.captionText === null ? null : { text: row.captionText, x: row.captionX, y: row.captionY },
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
  };
}
function runRow(state: GenerationRunState): typeof runs.$inferInsert {
  return {
    id: state.id,
    userId: state.ownerId,
    mode: state.mode,
    modeVersion: state.modeVersion,
    surface: state.surface,
    subjectPersonaId: state.subjectPersonaId,
    origin: state.origin,
    clientRequestId: state.clientRequestId,
    input: state.input,
    renderModel: state.renderModel,
    status: state.status,
    stage: state.stage,
    requestedOutputs: state.slots.length,
    deliveredOutputs: state.slots.filter((slot) => slot.status === 'delivered').length,
    chargedCredits: state.pricing.chargedCredits,
    planningFeeCredits: state.pricing.planningFeeCredits,
    perOutputCredits: state.pricing.perOutputCredits,
    chargeEntryId: state.pricing.chargeEntryId,
    refundEntryId: state.pricing.refundEntryId,
    refundedCredits: state.pricing.refundedCredits,
    allowance: state.pricing.allowance,
    isTeaser: state.pricing.teaser,
    parentRunId: state.lineage.parentRunId,
    parentSlotIndex: state.lineage.parentSlotIndex,
    workflowRunId: state.lineage.workflowRunId,
    workflowNodeId: state.lineage.workflowNodeId,
    failureCode: state.failure?.code ?? null,
    failureMessage: state.failure?.message ?? null,
    createdAt: state.createdAt,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
    cancelledAt: state.cancelledAt,
    deletedAt: state.deletedAt,
  };
}
function slotRow(runId: RunId, slot: RunSlot): typeof runSlots.$inferInsert {
  return {
    runId,
    slotIndex: slot.index,
    status: slot.status,
    title: slot.title,
    plan: slot.plan,
    assetId: slot.assetId,
    captionText: slot.caption?.text ?? null,
    captionX: slot.caption?.x ?? null,
    captionY: slot.caption?.y ?? null,
    failureCode: slot.failureCode,
    startedAt: slot.startedAt,
    finishedAt: slot.finishedAt,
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
