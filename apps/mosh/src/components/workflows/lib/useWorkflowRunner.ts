'use client';
import { toast } from '@/components/mosh/toast';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useRef, useState } from 'react';
import { meResponse } from '@/contracts/accounts';
import { getRunResponse } from '@/contracts/generation';
import {
  getWorkflowRunResponse,
  quoteWorkflowRunResponse,
  startWorkflowRunResponse,
  workflowResponse,
  type WorkflowRunStateResponse,
} from '@/contracts/workflows';
import { ApiError, apiClient } from '@/features/api/client';
import { newIdempotencyKey } from '@/features/api/idempotency';
import { paths } from '@/features/api/paths';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { isUltraRealNode } from './plan-gates';
import { serializeGraph, useWorkflowStore } from './store';
import { legacyDocToV1Graph } from './v1-graph';
const POLL_INTERVAL_MS = 2500;
const MAX_RUN_WAIT_MS = 48 * 60 * 1000;
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export function useWorkflowRunner() {
  const { ensureConsent } = useAiConsent();
  const [running, setRunning] = useState(false);
  const cancelRef = useRef(false);
  const failedDetailRef = useRef<Map<string, string>>(new Map());
  const { credits, setCredits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const applyNodeRuns = useCallback(async (run: WorkflowRunStateResponse) => {
    const store = useWorkflowStore.getState();
    for (const nodeRun of run.nodeRuns) {
      const node = store.nodes.find((entry) => entry.id === nodeRun.nodeId);
      if (!node) continue;
      if (nodeRun.status === 'completed') {
        const urls = (nodeRun.outputAssetIds ?? []).map((assetId) => paths.assetContent(assetId, 'original'));
        const isStudio = node.type === 'studioMode';
        store.updateNodeData(nodeRun.nodeId, {
          status: 'done',
          resultUrl: urls[0],
          resultUrls: urls.length > 1 || isStudio ? urls : undefined,
          resultAssetType: node.type === 'videoGenerate' ? 'video' : 'image',
          errorMsg: undefined,
        });
        continue;
      }
      if (nodeRun.status === 'failed') {
        let errorMsg = failedDetailRef.current.get(nodeRun.nodeId) ?? 'Generation failed. Credits refunded.';
        if (nodeRun.generationRunId && !failedDetailRef.current.has(nodeRun.nodeId)) {
          failedDetailRef.current.set(nodeRun.nodeId, errorMsg);
          try {
            const generationRun = await apiClient.request({
              method: 'GET',
              path: paths.run(nodeRun.generationRunId),
              response: getRunResponse,
            });
            if (generationRun.failure?.message) errorMsg = generationRun.failure.message;
            failedDetailRef.current.set(nodeRun.nodeId, errorMsg);
          } catch {}
        }
        store.updateNodeData(nodeRun.nodeId, { status: 'error', errorMsg });
        continue;
      }
      const status =
        nodeRun.status === 'waiting'
          ? 'queued'
          : nodeRun.status === 'running'
            ? 'running'
            : nodeRun.status === 'skipped'
              ? 'skipped'
              : 'idle';
      store.updateNodeData(nodeRun.nodeId, { status, errorMsg: undefined });
    }
  }, []);
  const run = useCallback(async () => {
    const store = useWorkflowStore.getState();
    if (store.running || !store.workflowId) return;
    if (!(await ensureConsent())) return;
    const workflowId = store.workflowId;
    const layout = serializeGraph(store);
    const { graph } = legacyDocToV1Graph(layout);
    if (!graph.nodes.some((node) => node.kind === 'generation')) return;
    try {
      await apiClient.request({
        method: 'PUT',
        path: paths.workflow(workflowId),
        body: { name: store.name, graph, layout },
        response: workflowResponse,
      });
      store.markSaved();
    } catch {
      toast.error('Could not save this workflow. Check your connections and try again.');
      return;
    }
    let quotedCredits: number;
    try {
      const quote = await apiClient.request({
        method: 'POST',
        path: paths.workflowQuotes(workflowId),
        response: quoteWorkflowRunResponse,
      });
      quotedCredits = quote.totalCredits;
    } catch (error) {
      if (error instanceof ApiError && error.status === 402) {
        let marked = false;
        for (const node of store.nodes) {
          if (isUltraRealNode(node)) {
            store.updateNodeData(node.id, { status: 'error', errorMsg: 'UltraReal needs the Atelier plan.' });
            marked = true;
          }
        }
        if (!marked) {
          for (const node of graph.nodes) {
            if (node.kind === 'generation') {
              store.updateNodeData(node.id, { status: 'error', errorMsg: error.message });
            }
          }
        }
      } else {
        toast.error(
          error instanceof ApiError
            ? error.message
            : 'Could not quote this workflow. Check your models and inputs.',
        );
      }
      return;
    }
    if (quotedCredits > credits) {
      openCreditPaywall({ requiredCredits: quotedCredits, currentCredits: credits });
      return;
    }
    cancelRef.current = false;
    failedDetailRef.current.clear();
    setRunning(true);
    store.setRunning(true);
    const generationIds = new Set(graph.nodes.filter((node) => node.kind === 'generation').map((node) => node.id));
    try {
      for (const id of generationIds) {
        store.updateNodeData(id, { status: 'queued', errorMsg: undefined });
      }
      const started = await apiClient.request({
        method: 'POST',
        path: paths.workflowRuns(workflowId),
        response: startWorkflowRunResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      const deadline = Date.now() + MAX_RUN_WAIT_MS;
      while (Date.now() < deadline) {
        if (cancelRef.current) {
          await apiClient
            .request({ method: 'POST', path: paths.workflowRunCancellation(started.workflowRunId) })
            .catch(() => {});
        }
        await sleep(POLL_INTERVAL_MS);
        try {
          const run = await apiClient.request({
            method: 'GET',
            path: paths.workflowRun(started.workflowRunId),
            response: getWorkflowRunResponse,
          });
          await applyNodeRuns(run);
          if (run.status !== 'running') break;
        } catch {}
        if (cancelRef.current) break;
      }
      const state = useWorkflowStore.getState();
      for (const id of generationIds) {
        const node = state.nodes.find((entry) => entry.id === id);
        if (node && node.data.status === 'queued') {
          state.updateNodeData(id, { status: 'idle' });
        }
      }
    } catch {
      const state = useWorkflowStore.getState();
      for (const id of generationIds) {
        const node = state.nodes.find((entry) => entry.id === id);
        if (node && (node.data.status === 'queued' || node.data.status === 'running')) {
          state.updateNodeData(id, { status: 'idle' });
        }
      }
    } finally {
      setRunning(false);
      useWorkflowStore.getState().setRunning(false);
      try {
        const me = await apiClient.request({ method: 'GET', path: paths.me(), response: meResponse });
        setCredits(Math.max(0, me.creditsBalance));
      } catch {}
    }
  }, [ensureConsent, applyNodeRuns, credits, openCreditPaywall, setCredits]);
  const cancel = useCallback(() => {
    cancelRef.current = true;
  }, []);
  return { run, cancel, running };
}
