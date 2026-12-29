import type { StudioWorkflowMode, WorkflowNode } from './types';
const ULTRAREAL_STUDIO_MODES: ReadonlySet<StudioWorkflowMode> = new Set<StudioWorkflowMode>(['newreal']);
export function isUltraRealStudioMode(mode: StudioWorkflowMode | undefined | null): boolean {
  return mode != null && ULTRAREAL_STUDIO_MODES.has(mode);
}
export function isUltraRealNode(node: Pick<WorkflowNode, 'type' | 'data'>): boolean {
  return node.type === 'studioMode' && isUltraRealStudioMode(node.data.studioGenerationMode ?? 'photoshoot');
}
export function graphUsesUltraReal(graph: { nodes: ReadonlyArray<Pick<WorkflowNode, 'type' | 'data'>> }): boolean {
  return graph.nodes.some(isUltraRealNode);
}
