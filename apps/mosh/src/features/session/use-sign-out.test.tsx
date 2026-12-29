import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestQueryClient } from '@/features/api/testing';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { meKeys } from './keys';
import { useSignOut } from './use-sign-out';
import type { signOut as serverSignOut } from '@/server/composition/http/auth-actions';
const push = vi.fn();
const signOut = vi.fn<typeof serverSignOut>(async () => ({ ok: true, data: undefined }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/server/composition/http/auth-actions', () => ({ signOut: () => signOut() }));
vi.mock('@/components/mosh/toast', () => ({ toast: { error: vi.fn() } }));
beforeEach(() => {
  push.mockClear();
  signOut.mockClear();
});
function wrapperWith(client: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
describe('useSignOut', () => {
  it('calls the server action, clears the query cache and navigates to sign-in', async () => {
    const client = createTestQueryClient();
    client.setQueryData(meKeys.me, { userId: 'x' });
    const { result } = renderHook(() => useSignOut(), { wrapper: wrapperWith(client) });
    result.current.mutate();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(signOut).toHaveBeenCalledOnce();
    expect(client.getQueryData(meKeys.me)).toBeUndefined();
    expect(push).toHaveBeenCalledWith('/sign-in');
  });
  it('still signs out locally when server revocation reports a failure', async () => {
    signOut.mockResolvedValueOnce({
      ok: false,
      error: { code: 'x', message: 'revocation failed' },
    });
    const client = createTestQueryClient();
    const { result } = renderHook(() => useSignOut(), { wrapper: wrapperWith(client) });
    result.current.mutate();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/sign-in'));
  });
});
