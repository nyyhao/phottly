import { workflowsRoutes } from '@/server/composition/http/workflows';
export const GET = workflowsRoutes.listWorkflows;
export const POST = workflowsRoutes.createWorkflow;
