import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { workflowsErrors } from '../../application/errors';
import { createWorkflowsRoutes, type WorkflowsHttpUseCases } from './routes';
const USER: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const WORKFLOW_ID = '00000000-0000-7000-8000-000000000001' as WorkflowId;
const WORKFLOW_RUN_ID = '00000000-0000-7000-8000-000000000002' as WorkflowRunId;
const GENERATION_RUN_ID = '00000000-0000-7000-8000-000000000003' as RunId;
const SAMPLE_GRAPH = { nodes: [{ id: 'n1', kind: 'prompt', text: 'hello' }], edges: [] };
const SAMPLE_WORKFLOW = {
  id: WORKFLOW_ID,
  ownerId: 'user-1' as UserId,
  name: 'My workflow',
  graph: SAMPLE_GRAPH,
  layout: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
};
function fakeUseCases(overrides: Partial<WorkflowsHttpUseCases> = {}): WorkflowsHttpUseCases {
  return {
    listWorkflows: vi.fn(),
    createWorkflow: vi.fn(),
    getWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
    deleteWorkflow: vi.fn(),
    startWorkflowRun: vi.fn(),
    quoteWorkflowRun: vi.fn(),
    getWorkflowRun: vi.fn(),
    cancelWorkflowRun: vi.fn(),
    ...overrides,
  } as unknown as WorkflowsHttpUseCases;
}
function buildRoutes(actor: Actor | null, useCases: WorkflowsHttpUseCases) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor as never });
  return createWorkflowsRoutes(defineRoute, () => useCases);
}
function getRequest(url: string): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'));
}
function jsonRequest(url: string, method: string, body?: unknown): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
describe('workflows http routes', () => {
  describe('listWorkflows', () => {
    it('passes the cursor and limit through', async () => {
      const useCases = fakeUseCases({
        listWorkflows: vi.fn(async () => ({
          items: [],
          nextCursor: null,
        })) as WorkflowsHttpUseCases['listWorkflows'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.listWorkflows(getRequest('/api/v1/workflows?cursor=abc&limit=5'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(useCases.listWorkflows).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ cursor: 'abc', limit: 5 }),
      );
    });
  });
  describe('createWorkflow', () => {
    it('refuses a body with no name', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.createWorkflow(
        jsonRequest('/api/v1/workflows', 'POST', { graph: SAMPLE_GRAPH }),
        {
          params: Promise.resolve({}),
        },
      );
      expect(response.status).toBe(400);
    });
    it('creates a workflow, embedding the actor in the command', async () => {
      const useCases = fakeUseCases({
        createWorkflow: vi.fn(async () => SAMPLE_WORKFLOW) as WorkflowsHttpUseCases['createWorkflow'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.createWorkflow(
        jsonRequest('/api/v1/workflows', 'POST', { name: 'My workflow', graph: SAMPLE_GRAPH }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.id).toBe(WORKFLOW_ID);
      expect(body.createdAt).toBe('2026-01-01T00:00:00.000Z');
      expect(useCases.createWorkflow).toHaveBeenCalledWith({
        actor: USER,
        name: 'My workflow',
        graph: SAMPLE_GRAPH,
      });
    });
    it('passes the layout document through untouched', async () => {
      const layout = {
        nodes: [{ id: 'n1', type: 'prompt', position: { x: 10, y: 20 }, data: { text: 'hello' } }],
        viewport: { x: 0, y: 0, zoom: 1 },
      };
      const useCases = fakeUseCases({
        createWorkflow: vi.fn(async () => ({
          ...SAMPLE_WORKFLOW,
          layout,
        })) as WorkflowsHttpUseCases['createWorkflow'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.createWorkflow(
        jsonRequest('/api/v1/workflows', 'POST', { name: 'My workflow', graph: SAMPLE_GRAPH, layout }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.layout).toEqual(layout);
      expect(useCases.createWorkflow).toHaveBeenCalledWith({
        actor: USER,
        name: 'My workflow',
        graph: SAMPLE_GRAPH,
        layout,
      });
    });
  });
  describe('getWorkflow', () => {
    it('maps not_found to a 404 envelope', async () => {
      const useCases = fakeUseCases({
        getWorkflow: vi.fn(async () => {
          throw workflowsErrors.workflowNotFound();
        }) as WorkflowsHttpUseCases['getWorkflow'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getWorkflow(getRequest(`/api/v1/workflows/${WORKFLOW_ID}`), {
        params: Promise.resolve({ id: WORKFLOW_ID }),
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe('workflows.workflow_not_found');
    });
  });
  describe('updateWorkflow', () => {
    it('updates with a partial body, embedding the actor and id in the command', async () => {
      const useCases = fakeUseCases({
        updateWorkflow: vi.fn(async () => ({
          ...SAMPLE_WORKFLOW,
          name: 'Renamed',
        })) as WorkflowsHttpUseCases['updateWorkflow'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.updateWorkflow(
        jsonRequest(`/api/v1/workflows/${WORKFLOW_ID}`, 'PUT', { name: 'Renamed' }),
        {
          params: Promise.resolve({ id: WORKFLOW_ID }),
        },
      );
      expect(response.status).toBe(200);
      expect((await response.json()).name).toBe('Renamed');
      expect(useCases.updateWorkflow).toHaveBeenCalledWith({
        actor: USER,
        id: WORKFLOW_ID,
        name: 'Renamed',
        graph: undefined,
      });
    });
  });
  describe('deleteWorkflow', () => {
    it('deletes and returns 204', async () => {
      const useCases = fakeUseCases({
        deleteWorkflow: vi.fn(async () => undefined) as WorkflowsHttpUseCases['deleteWorkflow'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.deleteWorkflow(jsonRequest(`/api/v1/workflows/${WORKFLOW_ID}`, 'DELETE'), {
        params: Promise.resolve({ id: WORKFLOW_ID }),
      });
      expect(response.status).toBe(204);
      expect(useCases.deleteWorkflow).toHaveBeenCalledWith(USER, WORKFLOW_ID);
    });
  });
  describe('startWorkflowRun', () => {
    it('starts a run and returns 201', async () => {
      const useCases = fakeUseCases({
        startWorkflowRun: vi.fn(async () => ({
          workflowRunId: WORKFLOW_RUN_ID,
          status: 'running',
          quotedCredits: 8,
        })) as WorkflowsHttpUseCases['startWorkflowRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.startWorkflowRun(
        jsonRequest(`/api/v1/workflows/${WORKFLOW_ID}/runs`, 'POST'),
        {
          params: Promise.resolve({ id: WORKFLOW_ID }),
        },
      );
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        workflowRunId: WORKFLOW_RUN_ID,
        status: 'running',
        quotedCredits: 8,
      });
      expect(useCases.startWorkflowRun).toHaveBeenCalledWith(USER, WORKFLOW_ID);
    });
  });
  describe('quoteWorkflowRun', () => {
    it('returns the per-node quote', async () => {
      const useCases = fakeUseCases({
        quoteWorkflowRun: vi.fn(async () => ({
          totalCredits: 8,
          perNode: { n1: 8 },
        })) as WorkflowsHttpUseCases['quoteWorkflowRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.quoteWorkflowRun(
        jsonRequest(`/api/v1/workflows/${WORKFLOW_ID}/quotes`, 'POST'),
        {
          params: Promise.resolve({ id: WORKFLOW_ID }),
        },
      );
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ totalCredits: 8, perNode: { n1: 8 } });
      expect(useCases.quoteWorkflowRun).toHaveBeenCalledWith(USER, WORKFLOW_ID);
    });
  });
  describe('getWorkflowRun', () => {
    it('maps a run with its node runs to the response contract', async () => {
      const useCases = fakeUseCases({
        getWorkflowRun: vi.fn(async () => ({
          id: WORKFLOW_RUN_ID,
          workflowId: WORKFLOW_ID,
          ownerId: 'user-1' as UserId,
          graph: SAMPLE_GRAPH,
          status: 'running',
          quotedCredits: 8,
          nodeRuns: [{ nodeId: 'n1', status: 'running', generationRunId: GENERATION_RUN_ID, outputAssetIds: [] }],
          createdAt: new Date('2026-01-01T00:00:00Z'),
          finishedAt: null,
        })) as WorkflowsHttpUseCases['getWorkflowRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getWorkflowRun(getRequest(`/api/v1/workflow-runs/${WORKFLOW_RUN_ID}`), {
        params: Promise.resolve({ id: WORKFLOW_RUN_ID }),
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.nodeRuns).toEqual([
        { nodeId: 'n1', status: 'running', generationRunId: GENERATION_RUN_ID, outputAssetIds: [] },
      ]);
      expect(body.finishedAt).toBeNull();
    });
  });
  describe('cancelWorkflowRun', () => {
    it('maps not_found to a 404 envelope', async () => {
      const useCases = fakeUseCases({
        cancelWorkflowRun: vi.fn(async () => {
          throw workflowsErrors.workflowRunNotFound();
        }) as WorkflowsHttpUseCases['cancelWorkflowRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.cancelWorkflowRun(
        jsonRequest(`/api/v1/workflow-runs/${WORKFLOW_RUN_ID}/cancellation`, 'POST'),
        { params: Promise.resolve({ id: WORKFLOW_RUN_ID }) },
      );
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe('workflows.run_not_found');
    });
  });
});
