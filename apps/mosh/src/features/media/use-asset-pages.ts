'use client';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import type { z } from 'zod';
import {
  archiveAssetResponse,
  listAssetsResponse,
  type AssetLibraryItemResponse,
  type ListAssetsQuery,
} from '@/contracts/media';
import { apiClient, paths } from '@/features/api';
import { assetKeys } from './keys';
type AssetPage = z.infer<typeof listAssetsResponse>;
export function useAssetPages(query: Omit<ListAssetsQuery, 'cursor'>) {
  const queryClient = useQueryClient();
  const queryKey = assetKeys.list(query);
  const result = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      apiClient.request({
        method: 'GET',
        path: paths.assets(),
        query: { ...query, ...(pageParam ? { cursor: pageParam } : {}) },
        response: listAssetsResponse,
        signal,
      }),
    getNextPageParam: (last: AssetPage) => last.nextCursor ?? undefined,
    staleTime: 0,
  });
  const items = useMemo(() => {
    const seen = new Set<string>();
    const out: AssetLibraryItemResponse[] = [];
    for (const page of result.data?.pages ?? []) {
      for (const item of page.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [result.data]);
  const pages = useMemo(() => (result.data?.pages ?? []).map((page) => page.items), [result.data]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isFetchNextPageError, refetch } = result;
  const loadMore = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);
  const remove = useCallback(
    async (assetId: string) => {
      await apiClient.request({ method: 'DELETE', path: paths.asset(assetId), response: archiveAssetResponse });
      queryClient.setQueriesData<InfiniteData<AssetPage>>({ queryKey: assetKeys.lists }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.id !== assetId),
              })),
            }
          : data,
      );
      void queryClient.invalidateQueries({ queryKey: assetKeys.lists, refetchType: 'none' });
    },
    [queryClient],
  );
  return {
    items,
    pages,
    status: result.data ? ('ready' as const) : result.isError ? ('error' as const) : ('loading' as const),
    hasMore: Boolean(hasNextPage),
    loadingMore: isFetchingNextPage,
    moreFailed: isFetchNextPageError,
    loadMore,
    refresh,
    remove,
  };
}
