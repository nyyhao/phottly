'use client';
import { Suspense, use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Spinner } from '@/components/mosh/spinner';
import { WorkflowCanvas } from '@/components/workflows/WorkflowCanvas';
import { workflowResponse } from '@/contracts/workflows';
import { apiClient } from '@/features/api/client';
import { paths } from '@/features/api/paths';
import { useWorkflowStore } from '@/components/workflows/lib/store';
import { v1GraphToLegacyDoc, type V1Graph } from '@/components/workflows/lib/v1-graph';
function WorkflowEditorBody({ workflowId }: { workflowId: string }) {
  const router = useRouter();
  const loadWorkflow = useWorkflowStore((state) => state.loadWorkflow);
  const reset = useWorkflowStore((state) => state.reset);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const workflow = await apiClient.request({
          method: 'GET',
          path: paths.workflow(workflowId),
          response: workflowResponse,
        });
        if (cancelled) return;
        loadWorkflow({
          id: workflow.id,
          name: workflow.name,
          data: workflow.layout ?? v1GraphToLegacyDoc(workflow.graph as V1Graph),
        });
        setState('ready');
      } catch {
        if (!cancelled) setState('missing');
      }
    })();
    return () => {
      cancelled = true;
      reset();
    };
  }, [workflowId, loadWorkflow, reset]);
  useEffect(() => {
    if (state === 'missing') {
      router.replace('/app/workflow');
    }
  }, [state, router]);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {state === 'ready' ? (
        <WorkflowCanvas workflowId={workflowId} />
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <Spinner size="lg" label="Loading workflow" className="text-mosh-muted" />
        </div>
      )}
    </div>
  );
}
export default function WorkflowEditorPage({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  const { id } = use(params);
  return (
    <DashboardLayout>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={null}>
          <WorkflowEditorBody workflowId={id} />
        </Suspense>
      </div>
    </DashboardLayout>
  );
}
