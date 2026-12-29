import { and, desc, eq, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { WorkflowListFilter, WorkflowQueries } from '../../application/ports';
import { validateGraph } from '../../domain/graph';
import type { Workflow } from '../../domain/workflow';
import { workflows } from './schema';
export function createWorkflowQueries(db: Database): WorkflowQueries {
  return {
    async list(ownerId: UserId, filter: WorkflowListFilter): Promise<Page<Workflow>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = typeof workflows.$inferSelect & {
        updatedAtText: string;
      };
      const rows: Row[] = await db
        .select({
          id: workflows.id,
          userId: workflows.userId,
          name: workflows.name,
          graph: workflows.graph,
          layout: workflows.layout,
          createdAt: workflows.createdAt,
          updatedAt: workflows.updatedAt,
          updatedAtText: sql<string>`${workflows.updatedAt}::text`,
        })
        .from(workflows)
        .where(
          and(
            eq(workflows.userId, ownerId),
            after === undefined
              ? undefined
              : sql`(${workflows.updatedAt}, ${workflows.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(workflows.updatedAt), desc(workflows.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toWorkflow),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.updatedAtText, id: last.id }) : null,
      };
    },
  };
}
function toWorkflow(row: typeof workflows.$inferSelect): Workflow {
  return {
    id: row.id as WorkflowId,
    ownerId: row.userId as UserId,
    name: row.name,
    graph: validateGraph(row.graph),
    layout: row.layout,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
