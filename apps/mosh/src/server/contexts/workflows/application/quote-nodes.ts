import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { generationNodes, resolveNodeInput, type WorkflowGraph } from '../domain/graph';
import type { GenerationPort } from './ports';
export type NodeQuotes = {
  readonly totalCredits: number;
  readonly perNode: Readonly<Record<string, number>>;
};
export async function quoteNodes(
  generation: GenerationPort,
  actor: Actor,
  graph: WorkflowGraph,
): Promise<NodeQuotes> {
  const perNode: Record<string, number> = {};
  let totalCredits = 0;
  for (const node of generationNodes(graph)) {
    const input = resolveNodeInput(graph, node.id, new Map());
    const quote = await generation.quote(actor, {
      mode: node.mode,
      ...(node.model ? { model: node.model } : {}),
      subjectPersonaId: node.subjectPersonaId as PersonaId | null,
      outputs: node.outputs,
      input,
    });
    perNode[node.id] = quote.credits;
    totalCredits += quote.credits;
  }
  return { totalCredits, perNode };
}
