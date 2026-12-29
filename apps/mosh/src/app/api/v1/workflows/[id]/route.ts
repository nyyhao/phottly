import { workflowsRoutes } from '@/server/composition/http/workflows';
export const GET = workflowsRoutes.getWorkflow;
export const PUT = workflowsRoutes.updateWorkflow;
export const DELETE = workflowsRoutes.deleteWorkflow;
