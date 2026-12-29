'use client';
import { formatRelativeTime } from '@/lib/format';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Plus, Trash2 } from '@/components/mosh/icons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/mosh/alert-dialog';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { EmptyState } from '@/components/mosh/empty-state';
import { IconButton } from '@/components/mosh/icon-button';
import { Skeleton } from '@/components/mosh/skeleton';
import { listWorkflowsResponse, workflowResponse, type WorkflowResponse } from '@/contracts/workflows';
import { apiClient } from '@/features/api/client';
import { paths } from '@/features/api/paths';
import type { WorkflowGraph } from '@/components/workflows/lib/types';
import { legacyDocToV1Graph, v1GraphToLegacyDoc, type V1Graph } from '@/components/workflows/lib/v1-graph';
import { MiniGraphPreview } from './MiniGraphPreview';
type WorkflowListRow = {
  id: string;
  name: string;
  updated_at: string;
  data?: unknown;
};
function asGraph(data: unknown): Pick<WorkflowGraph, 'nodes' | 'edges'> | null {
  if (!data || typeof data !== 'object') return null;
  const nodes = (data as WorkflowGraph).nodes;
  return Array.isArray(nodes) ? { nodes, edges: (data as WorkflowGraph).edges ?? [] } : null;
}
function v1ToListRow(workflow: WorkflowResponse): WorkflowListRow {
  return {
    id: workflow.id,
    name: workflow.name,
    updated_at: workflow.updatedAt,
    data: workflow.layout ?? v1GraphToLegacyDoc(workflow.graph as V1Graph),
  };
}
const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3';
export function WorkflowListPage() {
  const router = useRouter();
  const [workflows, setWorkflows] = useState<WorkflowListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows: WorkflowListRow[] = [];
        let cursor: string | undefined;
        do {
          const page = await apiClient.request({
            method: 'GET',
            path: paths.workflows(),
            query: { limit: 100, cursor },
            response: listWorkflowsResponse,
          });
          rows.push(...page.items.map(v1ToListRow));
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
        if (!cancelled) setWorkflows(rows);
      } catch {
        if (!cancelled) setError('Failed to load workflows.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const createWorkflow = useCallback(async () => {
    const data = {};
    setCreating(true);
    setError(null);
    try {
      const workflow = await apiClient.request({
        method: 'POST',
        path: paths.workflows(),
        body: { name: 'Untitled workflow', graph: legacyDocToV1Graph(data).graph, layout: data },
        response: workflowResponse,
        idempotencyKey: crypto.randomUUID(),
      });
      router.push(`/app/workflow/${workflow.id}`);
    } catch {
      setError('Failed to create workflow.');
    } finally {
      setCreating(false);
    }
  }, [router]);
  const deleteWorkflow = useCallback(async (workflow: WorkflowListRow) => {
    setDeletingId(workflow.id);
    setError(null);
    try {
      await apiClient.request({ method: 'DELETE', path: paths.workflow(workflow.id) });
      setWorkflows((current) => current.filter((row) => row.id !== workflow.id));
    } catch {
      setError(`Couldn’t delete “${workflow.name}”. Try again.`);
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  }, []);
  const openWorkflow = (id: string) => router.push(`/app/workflow/${id}`);
  const confirmingWorkflow = workflows.find((workflow) => workflow.id === confirmingId) ?? null;
  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-10">
        <p className="mosh-kicker text-[10px] text-mosh-accent-text">Automations</p>
        <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
          <h1 className="mosh-display text-[40px] leading-[0.9] text-mosh-fg sm:text-[56px]">Workflows</h1>
          <p className="mosh-pen mb-1 -rotate-6 text-[16px] leading-none text-mosh-blush sm:mb-2 sm:text-[19px]">
            wire it once
          </p>
        </div>
        <p className="mt-3 max-w-[56ch] text-[13.5px] font-medium leading-relaxed text-mosh-muted">
          Every step bills the same credits as the studio.
        </p>
      </header>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3 px-0.5">
          <h2 className="flex items-baseline gap-2 text-[15px] font-extrabold text-mosh-fg">
            Your workflows
            {!loading && workflows.length > 0 && (
              <Badge variant="soft" size="sm">
                {workflows.length}
              </Badge>
            )}
          </h2>
          <Button size="sm" loading={creating} disabled={creating} onClick={() => void createWorkflow()}>
            <Plus />
            New workflow
          </Button>
        </div>

        {error && (
          <Alert variant="danger" className="mb-3">
            <AlertIcon />
            <AlertContent>
              <AlertDescription>{error}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {loading ? (
          <div className={GRID} aria-hidden>
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} calm radius="lg" className="h-[196px] w-full" />
            ))}
          </div>
        ) : workflows.length === 0 ? (
          <EmptyState
            variant="dashed"
            doodle="circle"
            title="none yet"
            description="Add a prompt, connect a generation step and save the workflow for later."
          />
        ) : (
          <div className={GRID}>
            {workflows.map((workflow) => {
              const graph = asGraph(workflow.data);
              return (
                <Card
                  key={workflow.id}
                  interactive
                  size="sm"
                  role="link"
                  tabIndex={0}
                  aria-label={`Open ${workflow.name}`}
                  onClick={() => openWorkflow(workflow.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') openWorkflow(workflow.id);
                  }}
                >
                  <MiniGraphPreview graph={graph ?? { nodes: [], edges: [] }} />
                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-extrabold text-mosh-fg">{workflow.name}</p>
                      <p className="mt-1 flex items-center gap-1 text-[11.5px] font-semibold text-mosh-faint">
                        <Clock className="h-3 w-3" />
                        Edited {formatRelativeTime(workflow.updated_at)}
                      </p>
                    </div>
                    <IconButton
                      aria-label={`Delete ${workflow.name}`}
                      variant="ghost"
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        setConfirmingId(workflow.id);
                      }}
                      className="opacity-100 focus-visible:opacity-100 hover:bg-mosh-danger hover:text-mosh-danger-fg sm:opacity-0 sm:group-hover/card:opacity-100"
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <AlertDialog open={confirmingId !== null} onOpenChange={(open) => (open ? null : setConfirmingId(null))}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete “{confirmingWorkflow?.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Only the canvas goes. Saved photos and videos stay in Assets.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null}>Keep</AlertDialogCancel>
            <AlertDialogAction onConfirm={() => confirmingWorkflow && deleteWorkflow(confirmingWorkflow)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
