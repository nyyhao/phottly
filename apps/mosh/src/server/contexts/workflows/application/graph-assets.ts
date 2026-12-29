import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import type { WorkflowGraph } from '../domain/graph';
import { workflowsErrors } from './errors';
import type { MediaPort } from './ports';
export async function assertImageInputsUsable(
  media: MediaPort,
  ownerId: UserId,
  graph: WorkflowGraph,
): Promise<void> {
  const assetIds = [
    ...new Set(graph.nodes.filter((node) => node.kind === 'image_input').map((node) => node.assetId as AssetId)),
  ];
  if (assetIds.length === 0) return;
  const usable = await media.findUsableAssets(ownerId, assetIds);
  const usableIds = new Set(usable.map((asset) => asset.id));
  const missing = assetIds.find((id) => !usableIds.has(id));
  if (missing) throw workflowsErrors.imageAssetNotUsable(missing);
}
