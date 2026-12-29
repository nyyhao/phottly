import { and, eq } from 'drizzle-orm';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { WorkflowRepository } from '../../application/ports';
import { validateGraph, type WorkflowGraph } from '../../domain/graph';
import type { Workflow } from '../../domain/workflow';
import { workflows } from './schema';
export function createWorkflowRepository(db: Database): WorkflowRepository {
  return {
    async insert(tx, workflow) {
      const executor = toDbTransaction(tx);
      await executor.insert(workflows).values(workflowRow(workflow));
    },
    async get(ownerId, id, tx) {
      const executor = executorFor(db, tx);
      const [row] = await executor
        .select()
        .from(workflows)
        .where(and(eq(workflows.id, id), eq(workflows.userId, ownerId)));
      return row ? toWorkflow(row) : null;
    },
    async save(tx, workflow) {
      const executor = toDbTransaction(tx);
      const {
        id: _id,
        userId: _userId,
        createdAt: _createdAt,
        updatedAt: _updatedAt,
        ...changes
      } = workflowRow(workflow);
      await executor.update(workflows).set(changes).where(eq(workflows.id, workflow.id));
    },
    async delete(tx, id) {
      const executor = toDbTransaction(tx);
      await executor.delete(workflows).where(eq(workflows.id, id));
    },
  };
}
type WorkflowRow = typeof workflows.$inferSelect;
function toWorkflow(row: WorkflowRow): Workflow {
  return {
    id: row.id as WorkflowId,
    ownerId: row.userId as UserId,
    name: row.name,
    graph: loadGraph(row.id as WorkflowId, row.graph),
    layout: row.layout,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
function loadGraph(id: WorkflowId, raw: unknown): WorkflowGraph {
  try {
    return validateGraph(raw);
  } catch (cause) {
    throw new AppError('internal', 'workflows.corrupt_workflow', 'Stored workflow graph is inconsistent.', {
      details: { id },
      cause,
    });
  }
}
function workflowRow(workflow: Workflow): typeof workflows.$inferInsert {
  return {
    id: workflow.id,
    userId: workflow.ownerId,
    name: workflow.name,
    graph: workflow.graph,
    layout: workflow.layout,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt,
  };
}
