import type { ListAssetsQuery } from '@/contracts/media';
export const assetKeys = {
  lists: ['assets', 'list'] as const,
  list: (query: Omit<ListAssetsQuery, 'cursor'>) => ['assets', 'list', query] as const,
};
