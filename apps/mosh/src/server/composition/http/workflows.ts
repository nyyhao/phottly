import { createWorkflowsRoutes } from '@/server/contexts/workflows/interface/http/routes';
import { getApp } from '../app';
import { defineRoute } from '../http';
export const workflowsRoutes = createWorkflowsRoutes(defineRoute, () => getApp().workflows);
