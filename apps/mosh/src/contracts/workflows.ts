import { z } from 'zod';
import { isoDateTime, pageQuery, pageOf, uuidParam } from './common';
export const workflowRunStatusSchema = z.enum(['running', 'completed', 'failed', 'cancelled']);
export const workflowNodeRunStatusSchema = z.enum([
  'waiting',
  'running',
  'completed',
  'failed',
  'skipped',
  'cancelled',
]);
const graphField = z.unknown();
export const workflowResponse = z.object({
  id: uuidParam,
  ownerId: uuidParam,
  name: z.string(),
  graph: graphField,
  layout: graphField.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type WorkflowResponse = z.infer<typeof workflowResponse>;
export const workflowParams = z.object({ id: uuidParam });
export type WorkflowParams = z.infer<typeof workflowParams>;
export const listWorkflowsQuery = pageQuery;
export type ListWorkflowsQuery = z.infer<typeof listWorkflowsQuery>;
export const listWorkflowsResponse = pageOf(workflowResponse);
export const createWorkflowBody = z.object({
  name: z.string().trim().min(1),
  graph: graphField,
  layout: graphField.optional(),
});
export type CreateWorkflowBody = z.infer<typeof createWorkflowBody>;
export const createWorkflowResponse = workflowResponse;
export const getWorkflowResponse = workflowResponse;
export const updateWorkflowBody = z.object({
  name: z.string().trim().min(1).optional(),
  graph: graphField.optional(),
  layout: graphField.optional(),
});
export type UpdateWorkflowBody = z.infer<typeof updateWorkflowBody>;
export const updateWorkflowResponse = workflowResponse;
export const startWorkflowRunResponse = z.object({
  workflowRunId: uuidParam,
  status: workflowRunStatusSchema,
  quotedCredits: z.number().int().nonnegative(),
});
export type StartWorkflowRunResponse = z.infer<typeof startWorkflowRunResponse>;
export const quoteWorkflowRunResponse = z.object({
  totalCredits: z.number().int().nonnegative(),
  perNode: z.record(z.string(), z.number().int().nonnegative()),
});
export type QuoteWorkflowRunResponse = z.infer<typeof quoteWorkflowRunResponse>;
export const workflowRunParams = z.object({ id: uuidParam });
export type WorkflowRunParams = z.infer<typeof workflowRunParams>;
const workflowNodeRunResponse = z.object({
  nodeId: z.string(),
  status: workflowNodeRunStatusSchema,
  generationRunId: uuidParam.nullable(),
  outputAssetIds: z.array(uuidParam),
});
export const workflowRunStateResponse = z.object({
  id: uuidParam,
  workflowId: uuidParam,
  ownerId: uuidParam,
  graph: graphField,
  status: workflowRunStatusSchema,
  quotedCredits: z.number().int().nonnegative(),
  nodeRuns: z.array(workflowNodeRunResponse),
  createdAt: isoDateTime,
  finishedAt: isoDateTime.nullable(),
});
export type WorkflowRunStateResponse = z.infer<typeof workflowRunStateResponse>;
export const getWorkflowRunResponse = workflowRunStateResponse;
export const cancelWorkflowRunResponse = workflowRunStateResponse;
