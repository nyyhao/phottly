import { QueryClient, QueryClientProvider, type QueryClientConfig } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { apiClient, type ApiRequest } from './client';
import type { Query } from './paths';
export type ApiRequestLike = {
  readonly method: ApiRequest<unknown>['method'];
  readonly path: string;
  readonly query?: Query;
  readonly body?: unknown;
  readonly formData?: FormData;
  readonly idempotencyKey?: string;
  readonly signal?: AbortSignal;
};
export function stubApiClient(handler: (request: ApiRequestLike) => unknown) {
  return vi.spyOn(apiClient, 'request').mockImplementation(handler as never);
}
export function createTestQueryClient(config?: QueryClientConfig): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
    ...config,
  });
}
export function createQueryWrapper(config?: QueryClientConfig) {
  const client = createTestQueryClient(config);
  return function QueryWrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
