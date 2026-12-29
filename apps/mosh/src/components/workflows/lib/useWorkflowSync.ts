'use client';
import { useEffect, useRef, useState } from 'react';
import { workflowResponse } from '@/contracts/workflows';
import { apiClient } from '@/features/api/client';
import { paths } from '@/features/api/paths';
import { serializeGraph, useWorkflowStore } from './store';
import { legacyDocToV1Graph } from './v1-graph';
const SAVE_DEBOUNCE_MS = 1200;
export type WorkflowSaveState = 'saved' | 'saving' | 'dirty' | 'error';
export function useWorkflowSync(workflowId: string | null): WorkflowSaveState {
  const [asyncState, setAsyncState] = useState<'saved' | 'saving' | 'error'>('saved');
  const dirty = useWorkflowStore((state) => state.dirty);
  const name = useWorkflowStore((state) => state.name);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!workflowId || !dirty) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      const state = useWorkflowStore.getState();
      if (state.workflowId !== workflowId) return;
      setAsyncState('saving');
      try {
        const layout = serializeGraph(state);
        await apiClient.request({
          method: 'PUT',
          path: paths.workflow(workflowId),
          body: { name: state.name, graph: legacyDocToV1Graph(layout).graph, layout },
          response: workflowResponse,
        });
        state.markSaved();
        setAsyncState('saved');
      } catch {
        setAsyncState('error');
      }
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [workflowId, dirty, name]);
  if (asyncState === 'saving' || asyncState === 'error') return asyncState;
  return dirty ? 'dirty' : 'saved';
}
