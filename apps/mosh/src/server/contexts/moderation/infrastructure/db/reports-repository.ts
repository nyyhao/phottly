import { and, desc, eq, getColumns, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { Report } from '../../domain/report';
import type { ReportsRepository } from '../../application/ports';
import { reports } from './schema';
type ReportRow = typeof reports.$inferSelect;
function toReport(row: ReportRow): Report {
  return {
    id: row.id,
    reporterUserId: row.reporterUserId as UserId,
    target: { runId: row.runId as RunId | null, slotIndex: row.slotIndex, assetId: row.assetId as AssetId | null },
    reason: row.reason,
    details: row.details,
    status: row.status,
    refundCredits: row.refundCredits,
    refundEntryId: row.refundEntryId,
    resolutionNote: row.resolutionNote,
    resolvedBy: row.resolvedBy as UserId | null,
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
  };
}
const REPORT_TARGET_UNIQUE_CONSTRAINTS = new Set([
  'reports_reporter_asset_target_key',
  'reports_reporter_run_target_key',
]);
function targetMatch(reporterUserId: string, target: Report['target']) {
  return and(
    eq(reports.reporterUserId, reporterUserId),
    target.runId === null ? sql`${reports.runId} is null` : eq(reports.runId, target.runId),
    target.slotIndex === null ? sql`${reports.slotIndex} is null` : eq(reports.slotIndex, target.slotIndex),
    target.assetId === null ? sql`${reports.assetId} is null` : eq(reports.assetId, target.assetId),
  );
}
export function createReportsRepository(db: Database): ReportsRepository {
  return {
    async insert(tx, report) {
      const executor = toDbTransaction(tx);
      try {
        await executor.transaction(async (nested) => {
          await nested.insert(reports).values({
            id: report.id,
            reporterUserId: report.reporterUserId,
            runId: report.target.runId,
            slotIndex: report.target.slotIndex,
            assetId: report.target.assetId,
            reason: report.reason,
            details: report.details,
            status: report.status,
            refundCredits: report.refundCredits,
            refundEntryId: report.refundEntryId,
            resolutionNote: report.resolutionNote,
            resolvedBy: report.resolvedBy,
            resolvedAt: report.resolvedAt,
            createdAt: report.createdAt,
          });
        });
        return report;
      } catch (error) {
        if (!isUniqueViolation(error, REPORT_TARGET_UNIQUE_CONSTRAINTS)) throw error;
        const [row] = await executor
          .select()
          .from(reports)
          .where(targetMatch(report.reporterUserId, report.target));
        if (!row) throw error;
        return toReport(row);
      }
    },
    async findById(id) {
      const [row] = await db.select().from(reports).where(eq(reports.id, id));
      return row ? toReport(row) : null;
    },
    async findByReporterAndTarget(reporterUserId, target) {
      const [row] = await db.select().from(reports).where(targetMatch(reporterUserId, target));
      return row ? toReport(row) : null;
    },
    async claim(tx, id, resolution) {
      const executor = toDbTransaction(tx);
      const [row] = await executor
        .update(reports)
        .set({
          status: resolution.status,
          refundCredits: resolution.refundCredits,
          resolutionNote: resolution.resolutionNote,
          resolvedBy: resolution.resolvedBy,
          resolvedAt: resolution.resolvedAt,
        })
        .where(and(eq(reports.id, id), eq(reports.status, 'pending')))
        .returning();
      return row ? toReport(row) : null;
    },
    async revertClaim(tx, id) {
      const executor = toDbTransaction(tx);
      await executor
        .update(reports)
        .set({ status: 'pending', refundCredits: null, resolutionNote: null, resolvedBy: null, resolvedAt: null })
        .where(eq(reports.id, id));
    },
    async setRefundEntry(tx, id, refundEntryId) {
      const executor = toDbTransaction(tx);
      await executor.update(reports).set({ refundEntryId }).where(eq(reports.id, id));
    },
    async listByStatus(filter): Promise<Page<Report>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = ReportRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(reports), createdAtText: sql<string>`${reports.createdAt}::text` })
        .from(reports)
        .where(
          and(
            filter.status === undefined ? undefined : eq(reports.status, filter.status),
            after === undefined
              ? undefined
              : sql`(${reports.createdAt}, ${reports.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(reports.createdAt), desc(reports.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toReport),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
  };
}
function isUniqueViolation(error: unknown, constraints: ReadonlySet<string>): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    typeof cause.constraint === 'string' &&
    constraints.has(cause.constraint)
  );
}
