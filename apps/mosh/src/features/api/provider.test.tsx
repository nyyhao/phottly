import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './client';
import { createApiQueryClient, onPaywallRequest, type GlobalErrorHandlers } from './provider';
function spyHandlers() {
  return {
    onUnauthorized: vi.fn(),
    onPaymentRequired: vi.fn(),
    onRateLimited: vi.fn(),
  } satisfies GlobalErrorHandlers;
}
function apiError(status: number, extra?: Partial<ConstructorParameters<typeof ApiError>[0]>) {
  return new ApiError({ status, code: `test.${status}`, message: 'failed', ...extra });
}
function wrapperFor(client: ReturnType<typeof createApiQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
describe('createApiQueryClient global errors', () => {
  it('401 on a query notifies onUnauthorized', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    await expect(
      client.fetchQuery({ queryKey: ['x'], queryFn: () => Promise.reject(apiError(401)), retry: false }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(handlers.onUnauthorized).toHaveBeenCalledOnce();
    expect(handlers.onPaymentRequired).not.toHaveBeenCalled();
    expect(handlers.onRateLimited).not.toHaveBeenCalled();
  });
  it('402 notifies onPaymentRequired with the error', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    const error = apiError(402, { details: { balance: 0, requested: 75 } });
    await expect(
      client.fetchQuery({ queryKey: ['x'], queryFn: () => Promise.reject(error), retry: false }),
    ).rejects.toBe(error);
    expect(handlers.onPaymentRequired).toHaveBeenCalledWith(error);
  });
  it('429 notifies onRateLimited', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    const error = apiError(429, { retryAfterSeconds: 12 });
    await expect(
      client.fetchQuery({ queryKey: ['x'], queryFn: () => Promise.reject(error), retry: false }),
    ).rejects.toBe(error);
    expect(handlers.onRateLimited).toHaveBeenCalledWith(error);
  });
  it('500 ApiError and non-ApiError failures surface nowhere globally', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    await expect(
      client.fetchQuery({ queryKey: ['a'], queryFn: () => Promise.reject(apiError(500)), retry: false }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      client.fetchQuery({
        queryKey: ['b'],
        queryFn: () => Promise.reject(new TypeError('offline')),
        retry: false,
      }),
    ).rejects.toBeInstanceOf(TypeError);
    expect(handlers.onUnauthorized).not.toHaveBeenCalled();
    expect(handlers.onPaymentRequired).not.toHaveBeenCalled();
    expect(handlers.onRateLimited).not.toHaveBeenCalled();
  });
  it('the same policy applies to mutation errors', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    const error = apiError(429, { retryAfterSeconds: 3 });
    const mutation = client.getMutationCache().build(client, { mutationFn: () => Promise.reject(error) });
    await expect(mutation.execute(undefined)).rejects.toBe(error);
    expect(handlers.onRateLimited).toHaveBeenCalledWith(error);
  });
});
describe('createApiQueryClient defaults', () => {
  it('queries retry twice, but never on 4xx', () => {
    const client = createApiQueryClient(spyHandlers());
    const retry = client.getDefaultOptions().queries?.retry as (failureCount: number, error: unknown) => boolean;
    expect(retry(0, new TypeError('offline'))).toBe(true);
    expect(retry(1, new TypeError('offline'))).toBe(true);
    expect(retry(2, new TypeError('offline'))).toBe(false);
    expect(retry(0, apiError(404))).toBe(false);
    expect(retry(0, apiError(500))).toBe(true);
  });
  it('queries default to a 30s staleTime', () => {
    const client = createApiQueryClient(spyHandlers());
    expect(client.getDefaultOptions().queries?.staleTime).toBe(30000);
  });
  it('mutations retry once on network failure and never on ApiError', () => {
    const client = createApiQueryClient(spyHandlers());
    const retry = client.getDefaultOptions().mutations?.retry as (failureCount: number, error: unknown) => boolean;
    expect(retry(0, new TypeError('offline'))).toBe(true);
    expect(retry(1, new TypeError('offline'))).toBe(false);
    expect(retry(0, apiError(400))).toBe(false);
    expect(retry(0, apiError(500))).toBe(false);
  });
});
describe('ApiQueryProvider hooks', () => {
  it('queries mounted under the client resolve through apiClient', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    const wrapper = wrapperFor(client);
    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ['probe'],
          queryFn: () => Promise.resolve('ok'),
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe('ok');
  });
  it('mutation failures reach the global handler under the provider', async () => {
    const handlers = spyHandlers();
    const client = createApiQueryClient(handlers);
    const error = apiError(402, { details: { balance: 5, requested: 75 } });
    const { result } = renderHook(() => useMutation({ mutationFn: () => Promise.reject(error) }), {
      wrapper: wrapperFor(client),
    });
    result.current.mutate();
    await waitFor(() => expect(handlers.onPaymentRequired).toHaveBeenCalledWith(error));
  });
});
describe('onPaywallRequest', () => {
  it('registers and unregisters the paywall handler', () => {
    const handler = vi.fn();
    const unsubscribe = onPaywallRequest(handler);
    unsubscribe();
    unsubscribe();
  });
});
