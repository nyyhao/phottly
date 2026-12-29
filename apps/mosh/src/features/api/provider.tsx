'use client';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { toast } from '@/components/mosh/toast';
import { ApiError } from './client';
export type PaywallRequest = {
  readonly error?: ApiError;
  readonly planHint?: string;
};
let paywallHandler: ((request: PaywallRequest) => void) | null = null;
export function onPaywallRequest(handler: (request: PaywallRequest) => void): () => void {
  paywallHandler = handler;
  return () => {
    if (paywallHandler === handler) paywallHandler = null;
  };
}
export function requestPaywall(request: Omit<PaywallRequest, 'error'> = {}) {
  if (paywallHandler) paywallHandler(request);
  else toast('Plans and credit packs are on the way.');
}
export type GlobalErrorHandlers = {
  readonly onUnauthorized: () => void;
  readonly onPaymentRequired: (error: ApiError) => void;
  readonly onRateLimited: (error: ApiError) => void;
};
function signInPath(): string {
  const current = `${window.location.pathname}${window.location.search}`;
  return `/sign-in?redirectTo=${encodeURIComponent(current)}`;
}
function defaultHandlers(): GlobalErrorHandlers {
  return {
    onUnauthorized: () => window.location.assign(signInPath()),
    onPaymentRequired: (error) => {
      if (paywallHandler) paywallHandler({ error });
      else toast.error(error.message || 'That needs more credits.');
    },
    onRateLimited: (error) => {
      const seconds = error.retryAfterSeconds;
      toast.error(seconds ? `Too many requests — try again in ${seconds}s.` : error.message);
    },
  };
}
export function createApiQueryClient(handlers: GlobalErrorHandlers = defaultHandlers()): QueryClient {
  const onGlobalError = (error: Error) => {
    if (!(error instanceof ApiError)) return;
    if (error.status === 401) handlers.onUnauthorized();
    else if (error.status === 402) handlers.onPaymentRequired(error);
    else if (error.status === 429) handlers.onRateLimited(error);
  };
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30000,
        retry: (failureCount, error) =>
          failureCount < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
      mutations: {
        retry: (failureCount, error) => failureCount === 0 && !(error instanceof ApiError),
      },
    },
    queryCache: new QueryCache({ onError: onGlobalError }),
    mutationCache: new MutationCache({ onError: onGlobalError }),
  });
}
let browserQueryClient: QueryClient | undefined;
function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return createApiQueryClient();
  browserQueryClient ??= createApiQueryClient();
  return browserQueryClient;
}
export function ApiQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(getQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
