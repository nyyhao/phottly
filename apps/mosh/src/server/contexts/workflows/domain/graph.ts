import { z } from 'zod';
import { invalidGraph } from './errors';
import { WORKFLOW_OUTPUT_KINDS, WORKFLOW_SOCKET_KINDS, type WorkflowSocketKind } from './vocabulary';
export const MAX_NODES = 200;
export const MAX_EDGES = 400;
export const MAX_NODE_ID_LENGTH = 64;
export const MAX_TEXT_LENGTH = 4000;
export const MAX_MODE_KEY_LENGTH = 64;
export const MAX_OUTPUTS = 12;
export const MAX_SOCKETS_PER_NODE = 8;
const idPattern = /^[A-Za-z0-9_-]+$/;
const fieldPattern = /^[A-Za-z][A-Za-z0-9_]*$/;
const modePattern = /^[a-z][a-z0-9_]*$/;
const nodeId = z.string().min(1).max(MAX_NODE_ID_LENGTH).regex(idPattern);
const socketField = z.string().min(1).max(64).regex(fieldPattern);
const socketSchema = z
  .object({
    field: socketField,
    kind: z.enum(WORKFLOW_SOCKET_KINDS),
    required: z.boolean(),
    multiple: z.boolean(),
  })
  .strict();
export type WorkflowSocket = z.infer<typeof socketSchema>;
const promptNodeSchema = z
  .object({
    id: nodeId,
    kind: z.literal('prompt'),
    text: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().min(1).max(MAX_TEXT_LENGTH)),
  })
  .strict();
const imageInputNodeSchema = z
  .object({
    id: nodeId,
    kind: z.literal('image_input'),
    assetId: z.uuid(),
  })
  .strict();
const generationNodeSchema = z
  .object({
    id: nodeId,
    kind: z.literal('generation'),
    mode: z.string().min(1).max(MAX_MODE_KEY_LENGTH).regex(modePattern),
    model: z
      .string()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9][a-z0-9._-]*$/)
      .optional(),
    outputKind: z.enum(WORKFLOW_OUTPUT_KINDS),
    subjectPersonaId: z.uuid().nullable().default(null),
    outputs: z.number().int().min(1).max(MAX_OUTPUTS).default(1),
    input: z.record(z.string(), z.unknown()).default({}),
    sockets: z.array(socketSchema).max(MAX_SOCKETS_PER_NODE).default([]),
  })
  .strict()
  .refine(
    (node) => new Set(node.sockets.map((socket) => socket.field)).size === node.sockets.length,
    'A node cannot declare the same socket field twice.',
  )
  .refine(
    (node) => node.sockets.every((socket) => !Object.hasOwn(node.input, socket.field)),
    'A socket field is filled from edges and cannot also be a literal input value.',
  );
const nodeSchema = z.discriminatedUnion('kind', [promptNodeSchema, imageInputNodeSchema, generationNodeSchema]);
export type PromptNode = z.infer<typeof promptNodeSchema>;
export type ImageInputNode = z.infer<typeof imageInputNodeSchema>;
export type GenerationNode = z.infer<typeof generationNodeSchema>;
export type WorkflowNode = PromptNode | ImageInputNode | GenerationNode;
const edgeSchema = z
  .object({
    id: z.string().min(1).max(MAX_NODE_ID_LENGTH).regex(idPattern),
    source: nodeId,
    target: nodeId,
    targetField: socketField,
  })
  .strict();
export type WorkflowEdge = z.infer<typeof edgeSchema>;
const rawGraphSchema = z
  .object({
    nodes: z.array(nodeSchema).max(MAX_NODES),
    edges: z.array(edgeSchema).max(MAX_EDGES),
  })
  .strict();
export type WorkflowGraph = {
  readonly nodes: readonly WorkflowNode[];
  readonly edges: readonly WorkflowEdge[];
};
export function isGenerationNode(node: WorkflowNode): node is GenerationNode {
  return node.kind === 'generation';
}
function outputKindOf(node: WorkflowNode): WorkflowSocketKind | null {
  if (node.kind === 'prompt') return 'text';
  if (node.kind === 'image_input') return 'image';
  return node.outputKind === 'image' ? 'image' : null;
}
export function validateGraph(raw: unknown): WorkflowGraph {
  const parsed = rawGraphSchema.safeParse(raw);
  if (!parsed.success) {
    throw invalidGraph('The workflow graph is not shaped correctly.', {
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
  }
  const { nodes, edges } = parsed.data;
  const nodeIds = new Set(nodes.map((node) => node.id));
  if (nodeIds.size !== nodes.length) throw invalidGraph('Node ids must be unique.');
  const edgeIds = new Set(edges.map((edge) => edge.id));
  if (edgeIds.size !== edges.length) throw invalidGraph('Edge ids must be unique.');
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const socketsByNode = new Map(
    nodes.map((node) => [
      node.id,
      node.kind === 'generation' ? new Map(node.sockets.map((socket) => [socket.field, socket])) : null,
    ]),
  );
  const incomingByTargetField = new Map<string, WorkflowEdge[]>();
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    if (!source)
      throw invalidGraph(`Edge "${edge.id}" connects from a node that does not exist.`, { edge: edge.id });
    const target = nodeById.get(edge.target);
    if (!target)
      throw invalidGraph(`Edge "${edge.id}" connects to a node that does not exist.`, { edge: edge.id });
    if (edge.source === edge.target)
      throw invalidGraph(`Edge "${edge.id}" connects a node to itself.`, { edge: edge.id });
    const sockets = socketsByNode.get(edge.target);
    const socket = sockets?.get(edge.targetField);
    if (!sockets || !socket) {
      throw invalidGraph(
        `Edge "${edge.id}" targets a socket "${edge.targetField}" that node "${edge.target}" does not declare.`,
        {
          edge: edge.id,
        },
      );
    }
    const sourceKind = outputKindOf(source);
    if (sourceKind !== socket.kind) {
      throw invalidGraph(
        `Edge "${edge.id}" connects a "${sourceKind ?? 'video'}" output to a "${socket.kind}" socket.`,
        {
          edge: edge.id,
        },
      );
    }
    const key = `${edge.target}.${edge.targetField}`;
    const incoming = incomingByTargetField.get(key) ?? [];
    incoming.push(edge);
    incomingByTargetField.set(key, incoming);
  }
  for (const node of nodes) {
    if (node.kind !== 'generation') continue;
    for (const socket of node.sockets) {
      const incoming = incomingByTargetField.get(`${node.id}.${socket.field}`) ?? [];
      if (socket.required && incoming.length === 0) {
        throw invalidGraph(`Node "${node.id}" requires a connection on socket "${socket.field}".`, {
          node: node.id,
        });
      }
      if (!socket.multiple && incoming.length > 1) {
        throw invalidGraph(`Node "${node.id}" accepts only one connection on socket "${socket.field}".`, {
          node: node.id,
        });
      }
    }
  }
  assertAcyclic(nodeIds, edges);
  return { nodes, edges };
}
function assertAcyclic(nodeIds: ReadonlySet<string>, edges: readonly WorkflowEdge[]): void {
  const indegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  for (const id of nodeIds) indegree.set(id, 0);
  for (const edge of edges) {
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }
  const queue = [...nodeIds].filter((id) => (indegree.get(id) ?? 0) === 0);
  let visited = 0;
  while (queue.length > 0) {
    const id = queue.shift()!;
    visited += 1;
    for (const next of adjacency.get(id) ?? []) {
      const remaining = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  if (visited !== nodeIds.size) throw invalidGraph('The workflow graph contains a cycle.');
}
export function generationNodes(graph: WorkflowGraph): readonly GenerationNode[] {
  return graph.nodes.filter(isGenerationNode);
}
export function dependenciesOf(graph: WorkflowGraph, nodeId: string): readonly string[] {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const deps = new Set<string>();
  for (const edge of graph.edges) {
    if (edge.target !== nodeId) continue;
    const source = nodeById.get(edge.source);
    if (source && source.kind === 'generation') deps.add(source.id);
  }
  return [...deps];
}
export function downstreamGenerationNodes(graph: WorkflowGraph, nodeId: string): readonly string[] {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }
  const result = new Set<string>();
  const stack = [...(adjacency.get(nodeId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (result.has(current)) continue;
    const node = nodeById.get(current);
    if (node?.kind === 'generation') result.add(current);
    for (const next of adjacency.get(current) ?? []) stack.push(next);
  }
  return [...result];
}
export type UpstreamValue =
  | {
      readonly text?: string;
    }
  | {
      readonly assetIds?: readonly string[];
    };
export function resolveNodeInput(
  graph: WorkflowGraph,
  nodeId: string,
  upstream: ReadonlyMap<string, UpstreamValue>,
): Record<string, unknown> {
  const node = graph.nodes.find((entry) => entry.id === nodeId);
  if (!node || node.kind !== 'generation')
    throw invalidGraph(`Node "${nodeId}" is not a generation node.`, { node: nodeId });
  const nodeById = new Map(graph.nodes.map((entry) => [entry.id, entry]));
  const resolved: Record<string, unknown> = { ...node.input };
  for (const socket of node.sockets) {
    const incoming = graph.edges.filter((edge) => edge.target === nodeId && edge.targetField === socket.field);
    if (socket.kind === 'text') {
      const value = firstTextValue(incoming, nodeById, upstream);
      if (value !== undefined) resolved[socket.field] = value;
      continue;
    }
    const values = imageValues(incoming, nodeById, upstream);
    if (values.length === 0) continue;
    resolved[socket.field] = socket.multiple ? values : values[0];
  }
  return resolved;
}
function sourceValue(
  source: WorkflowNode,
  upstream: ReadonlyMap<string, UpstreamValue>,
): UpstreamValue | undefined {
  if (source.kind === 'prompt') return { text: source.text };
  if (source.kind === 'image_input') return { assetIds: [source.assetId] };
  return upstream.get(source.id);
}
function firstTextValue(
  edges: readonly WorkflowEdge[],
  nodeById: ReadonlyMap<string, WorkflowNode>,
  upstream: ReadonlyMap<string, UpstreamValue>,
): string | undefined {
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const value = source && sourceValue(source, upstream);
    if (value && 'text' in value && value.text !== undefined) return value.text;
  }
  return undefined;
}
function imageValues(
  edges: readonly WorkflowEdge[],
  nodeById: ReadonlyMap<string, WorkflowNode>,
  upstream: ReadonlyMap<string, UpstreamValue>,
): readonly string[] {
  const values: string[] = [];
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const value = source && sourceValue(source, upstream);
    if (value && 'assetIds' in value && value.assetIds) values.push(...value.assetIds);
  }
  return values;
}
