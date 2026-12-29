import { integer, jsonb, pgSchema, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { createdAt, optionalTimestamp, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
export const workflowsSchema = pgSchema('workflows');
export const workflowRunStatus = workflowsSchema.enum('workflow_run_status', [
  'running',
  'completed',
  'failed',
  'cancelled',
]);
export const workflowNodeStatus = workflowsSchema.enum('workflow_node_status', [
  'waiting',
  'running',
  'completed',
  'failed',
  'skipped',
  'cancelled',
]);
export const workflows = workflowsSchema.table('workflows', {
  id: uuid('id').primaryKey(),
  userId: ownerUserId(),
  name: text('name').notNull(),
  graph: jsonb('graph').notNull(),
  layout: jsonb('layout'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export const workflowRuns = workflowsSchema.table('workflow_runs', {
  id: uuid('id').primaryKey(),
  workflowId: uuid('workflow_id')
    .notNull()
    .references((): AnyPgColumn => workflows.id, { onDelete: 'cascade' }),
  userId: ownerUserId(),
  graphSnapshot: jsonb('graph_snapshot').notNull(),
  status: workflowRunStatus('status').notNull(),
  quotedCredits: integer('quoted_credits').notNull(),
  createdAt: createdAt(),
  finishedAt: optionalTimestamp('finished_at'),
});
export const workflowNodeRuns = workflowsSchema.table(
  'workflow_node_runs',
  {
    workflowRunId: uuid('workflow_run_id')
      .notNull()
      .references((): AnyPgColumn => workflowRuns.id, { onDelete: 'cascade' }),
    nodeId: text('node_id').notNull(),
    status: workflowNodeStatus('status').notNull(),
    generationRunId: uuid('generation_run_id'),
    outputAssetIds: uuid('output_asset_ids').array(),
  },
  (table) => [primaryKey({ columns: [table.workflowRunId, table.nodeId] })],
);
