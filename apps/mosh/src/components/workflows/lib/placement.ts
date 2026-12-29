import type { WorkflowNode } from './types';

export function nextStepPosition(nodes: WorkflowNode[], center: { x: number; y: number }) {
  if (nodes.length === 0) return { x: center.x - 124, y: center.y - 96 };
  const left = Math.min(...nodes.map((node) => node.position.x));
  const right = Math.max(...nodes.map((node) => node.position.x + (node.measured?.width ?? 288)));
  const bottom = Math.max(...nodes.map((node) => node.position.y + (node.measured?.height ?? 372)));
  const last = nodes[nodes.length - 1];
  const x = last.position.x + (last.measured?.width ?? 288) + 96;
  const y = last.position.y;
  const free = nodes.every(
    (node) =>
      x >= node.position.x + (node.measured?.width ?? 288) + 48 ||
      x + 336 <= node.position.x ||
      y >= node.position.y + (node.measured?.height ?? 372) + 48 ||
      y + 420 <= node.position.y,
  );
  if (free && x <= Math.max(left + 800, right - 288)) return { x, y };
  return { x: left, y: bottom + 96 };
}
